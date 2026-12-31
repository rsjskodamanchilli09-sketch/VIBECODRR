import ts from 'typescript';
import { inspectResources, scriptChecks } from './readiness';
import { classify } from './classify';
import { html } from './html';
import { levels, type Source, type Report, type Check, type Add, type Mode } from './model';
const code = /\.[cm]?[jt]sx?$/i;
const suffix = [
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.mts',
  '.cts',
  '.json',
  '.vue',
  '.svelte',
  '.astro',
  '.css',
  '.scss',
];
function normalize(raw: string) {
  const parts: string[] = [];
  for (const p of raw.split('/')) {
    if (!p || p === '.') continue;
    if (p === '..') {
      if (!parts.length) return null;
      parts.pop();
    } else parts.push(p);
  }
  return parts.join('/');
}
const folder = (p: string) => p.slice(0, p.lastIndexOf('/') + 1);
function location(sf: ts.SourceFile, pos: number) {
  const p = sf.getLineAndCharacterOfPosition(pos);
  return { line: p.line + 1, column: p.character + 1 };
}
const diagnostics: Record<number, string> = {
  2322: 'Assigned value does not match its type',
  2345: 'Argument does not match the expected type',
  2451: 'Variable is declared more than once',
  1117: 'Repeated object property',
  2300: 'Duplicate identifier',
};
function diagnostic(sf: ts.SourceFile, d: ts.Diagnostic, add: Add, semantic = false) {
  const syntax: Record<number, string> = {
    1005: 'Expected punctuation or a token',
    1109: 'Expected an expression',
    1128: 'Expected a declaration or statement',
    1002: 'Unclosed string',
    1161: 'Unclosed regular expression',
    17008: 'Missing closing JSX tag',
    17002: 'Mismatched JSX tags',
    1136: 'Expected an object property',
    1134: 'Invalid variable declaration',
  };
  add({
    path: sf.fileName,
    group: 'Code',
    level: semantic ? 'Warning' : 'Error',
    title: (diagnostics[d.code] || syntax[d.code] || 'Syntax error') + ' · TS' + d.code,
    ...location(sf, d.start || 0),
    fix: semantic
      ? 'Compare the declared type with the value and call site. Confirm with your project’s own type checker.'
      : 'Check the highlighted position and the previous line for incomplete expressions, brackets, tags or quotes.',
  });
}
function checkCode(sf: ts.SourceFile, ctx: Check, snippets: string[], main: string[] = []) {
  const text: string[] = [];
  const path = sf.fileName;
  const walk = (node: ts.Node) => {
    if (ts.isDebuggerStatement(node))
      ctx.add({
        group: 'Code',
        path,
        level: 'Suggestion',
        title: 'Review a debugger statement',
        fix: 'Remove this breakpoint from production code if it was left over from development.',
        ...location(sf, node.getStart(sf)),
      });
    if (ts.isBlock(node)) {
      const at = node.statements.findIndex((n) => ts.isReturnStatement(n) || ts.isThrowStatement(n));
      if (at >= 0) {
        const dead = node.statements
          .slice(at + 1)
          .find((n) => ts.isExpressionStatement(n) || ts.isReturnStatement(n) || ts.isThrowStatement(n));
        if (dead)
          ctx.add({
            group: 'Code',
            path,
            level: 'Warning',
            title: 'Statement after return or throw',
            fix: 'This statement cannot run after the earlier unconditional exit in the same block. Check the branch and place the action before the exit if intended.',
            ...location(sf, dead.getStart(sf)),
          });
      }
    }
    let spec: ts.Node | undefined;
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) spec = node.moduleSpecifier;
    else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
    )
      spec = node.arguments[0];
    if (spec && ts.isStringLiteralLike(spec)) {
      const pos = location(sf, spec.getStart(sf));
      ctx.reference(path, spec.text, pos.line, 'import', pos.column);
    }
    if (ts.isJsxText(node)) {
      text.push(node.text);
      if (
        ts.isJsxElement(node.parent) &&
        ['h1', 'title'].includes(node.parent.openingElement.tagName.getText(sf))
      )
        main.push(node.text);
    }
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const tag = node.tagName.getText(sf);
      const attrs = node.attributes.properties;
      let alt = false,
        dynamic = false;
      for (const item of attrs) {
        if (ts.isJsxSpreadAttribute(item)) {
          dynamic = true;
          continue;
        }
        const name = item.name.getText(sf);
        if (name === 'alt') alt = true;
        const a = item.initializer;
        const val = a && ts.isJsxExpression(a) ? a.expression : a;
        if (val && ts.isStringLiteralLike(val) && ['href', 'poster', 'src'].includes(name)) {
          const pos = location(sf, item.getStart(sf));
          if (name === 'href' || val.text.startsWith('/'))
            ctx.reference(path, val.text, pos.line, name === 'href' ? 'link' : 'asset', pos.column);
        }
      }
      if (tag === 'img' && !alt && !dynamic)
        ctx.add({
          path,
          group: 'Accessibility',
          level: 'Warning',
          title: 'Image has no alt attribute',
          fix: 'Describe the image in alt text or use alt="" if decorative.',
          ...location(sf, node.getStart(sf)),
        });
    }
    ts.forEachChild(node, walk);
  };
  walk(sf);
  if (!/([/\\]|^)(tests?|fixtures?|__tests__|spec)([/\\]|$)|\.(test|spec)\./i.test(path))
    snippets.push(text.length ? text.join(' ').slice(0, 28000) : sf.text.slice(0, 28000));
}
function typeChecks(files: Map<string, ts.SourceFile>, add: Add, notes: Set<string>) {
  if (!files.size) return;
  const options: ts.CompilerOptions = {
    noEmit: true,
    noLib: true,
    noResolve: true,
    types: [],
    allowJs: true,
    allowNonTsExtensions: true,
    jsx: ts.JsxEmit.Preserve,
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleDetection: ts.ModuleDetectionKind.Force,
    skipLibCheck: true,
  };
  const host: ts.CompilerHost = {
    getSourceFile: (p) => files.get(p),
    fileExists: (p) => files.has(p),
    readFile: (p) => files.get(p)?.text,
    getCanonicalFileName: (p) => p,
    getCurrentDirectory: () => '',
    getDefaultLibFileName: () => '',
    getNewLine: () => '\n',
    useCaseSensitiveFileNames: () => true,
    writeFile: () => {},
  };
  const program = ts.createProgram([...files.keys()], options, host);
  let checked = 0;
  for (const sf of files.values()) {
    const syntax = program.getSyntacticDiagnostics(sf);
    for (const d of syntax.slice(0, 30)) diagnostic(sf, d, add);
    if (syntax.length > 30) notes.add('Only the first 30 syntax errors per file are shown.');
    if (!syntax.length && /\.[cm]?tsx?$/i.test(sf.fileName)) {
      if (++checked > 200) {
        notes.add('Type hints are limited to the first 200 TypeScript files.');
        continue;
      }
      for (const d of program.getSemanticDiagnostics(sf)) {
        // Without external type declarations, JSX props and library signatures are unreliable.
        // Keep only standalone conflicts and direct, known primitive mismatches.
        const primitive =
          [2322, 2345].includes(d.code) &&
          /type '(?:string|number|boolean|bigint)' is not assignable to (?:parameter of )?type '(?:string|number|boolean|bigint)'/i.test(
            ts.flattenDiagnosticMessageText(d.messageText, ' ')
          );
        if (primitive || [2451, 1117, 2300].includes(d.code)) diagnostic(sf, d, add, true);
      }
    }
  }
}
function css(path: string, text: string, ctx: Check) {
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  let at = 0,
    line = 1;
  for (const m of clean.matchAll(/(?:url\(\s*|@import\s+)(['"]?)([^'"\s()]+)\1/gi)) {
    for (; at < m.index!; at++) if (clean[at] === '\n') line++;
    if (!m[2].startsWith('~')) ctx.reference(path, m[2], line, 'asset');
  }
}
export function inspect(
  data: { name: string; files: Source[]; skipped: number },
  mode: Mode,
  progress = (s: string) => {}
): Report {
  const began = performance.now();
  let pages = 0;
  const live = mode === 'Live page',
    { files, skipped, name } = data;
  const paths = new Set(files.map((f) => f.path)),
    lower = new Map(files.map((f) => [f.path.toLowerCase(), f.path]));
  const isApp = paths.has('package.json'),
    notes = new Set<string>(),
    snippets: string[] = [],
    main: string[] = [],
    stack = new Set<string>();
  const sources = new Map<string, ts.SourceFile>();
  const issues: Report['issues'] = [],
    seen = new Set<string>();
  let checked = 0,
    codeBytes = 0,
    refs = 0;
  const add: Add = (i) => {
    if (issues.length >= 600) {
      notes.add('Showing up to 600 findings. Run again on a smaller folder for more detail.');
      return;
    }
    const id = [i.path, i.line, i.column, i.title, i.target].join('|');
    if (!seen.has(id)) {
      issues.push(i);
      seen.add(id);
    }
  };
  const resources = inspectResources(files, add);
  const aliases = new Map<string, string>();
  const packageRefs = new Map<string, { path: string; line: number; column?: number }>();
  const manifests = files.filter((f) => f.path.endsWith('package.json') && f.text);
  const standard = new Set(
    'assert async_hooks buffer child_process cluster console constants crypto dgram diagnostics_channel dns domain events fs http http2 https module net os path perf_hooks process punycode querystring readline repl stream string_decoder sys timers tls trace_events tty url util v8 vm wasi worker_threads zlib test sqlite inspector node'.split(
      ' '
    )
  );
  let manifest: Record<string, any> | undefined;
  for (const f of files) {
    if (!f.text || !/(?:^|\/)([tj]sconfig(?:[.][\w-]+)?)\.json$/.test(f.path)) continue;
    const raw = ts.parseConfigFileTextToJson(f.path, f.text).config?.compilerOptions;
    if (!raw || !raw.paths || typeof raw.paths !== 'object') continue;
    for (const [key, value] of Object.entries(raw.paths))
      if (
        key.endsWith('/*') &&
        Array.isArray(value) &&
        typeof value[0] === 'string' &&
        value[0].endsWith('/*')
      )
        aliases.set(
          key.slice(0, -1),
          folder(f.path) +
            (typeof raw.baseUrl === 'string' ? raw.baseUrl + '/' : '') +
            value[0].slice(0, -1)
        );
  }
  const ctx: Check = {
    add,
    inline: (path, source, line) => {
      if (source.length > 250000 || sources.size >= 650 || codeBytes + source.length > 6500000) {
        notes.add('Some inline scripts exceeded the compiler limit.');
        return;
      }
      codeBytes += source.length;
      const sf = ts.createSourceFile(path + '.inline.js', source, ts.ScriptTarget.Latest, true);
      const localAdd: Add = (i) => add({ ...i, path, line: i.line + line - 1 });
      const result = ts.transpileModule(source, {
        fileName: 'inline.js',
        compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext },
        reportDiagnostics: true,
      });
      for (const d of (result.diagnostics || []).slice(0, 20))
        if (d.start !== undefined) diagnostic(sf, d, localAdd);
      checkCode(
        sf,
        {
          add: localAdd,
          reference: (_, value, row, k, col) => ctx.reference(path, value, line + row - 1, k, col),
        },
        snippets
      );
      stack.add('JavaScript');
    },
    reference: (path, raw, line, kind, column) => {
      if (live || ++refs > 50000) {
        if (!live) notes.add('Reference checks stopped after 50,000 links.');
        return;
      }
      let ref = raw.trim().split(/[?#]/)[0];
      if (!ref || ref.length > 512 || /^(?:[a-z][\w+.-]*:|\/\/)|[{}$%<>]/i.test(ref)) return;
      const alias = kind === 'import' ? [...aliases].find(([k]) => ref.startsWith(k)) : undefined;
      if (kind === 'import' && !alias && !/^(\.{1,2}\/|\/)/.test(ref)) {
        const pkg = ref.match(/^(?:@[a-z0-9-]+\/)?[a-z0-9][\w.-]*(?=\/|$)/i)?.[0];
        if (pkg && !standard.has(pkg) && !packageRefs.has(pkg) && !path.endsWith('.html'))
          packageRefs.set(pkg, { path, line, column });
        return;
      }
      if (kind === 'link' && isApp && !/\.[a-z0-9]{2,7}$/i.test(ref)) return;
      const fromRoot = ref.startsWith('/');
      const target = normalize(
        alias ? alias[1] + ref.slice(alias[0].length) : fromRoot ? ref : folder(path) + ref
      );
      if (target === null) return;
      const base = [target];
      if (fromRoot) base.push('public/' + target);
      if (kind === 'import') {
        if (/\.([cm]?)js$/.test(target))
          base.push(target.replace(/\.([cm]?)js$/, '.$1ts'), target.replace(/\.js$/, '.tsx'));
        for (const ext of suffix) base.push(target + ext, target + '/index' + ext);
      } else if (kind === 'link')
        for (const b of [...base]) base.push(b + '.html', (b ? b + '/' : '') + 'index.html');
      if (base.some((b) => paths.has(b))) return;
      if (!target || /^(?:node_modules|dist|build|_next|\.next|vendor|out)\//.test(target)) return;
      const found = base.map((b) => lower.get(b.toLowerCase())).find(Boolean);
      const group = kind === 'link' ? 'Navigation' : 'Files';
      if (found)
        add({
          path,
          line,
          column,
          level: 'Warning',
          group,
          title: 'Filename case differs',
          target: found,
          fix: 'Match the exact uppercase and lowercase letters of this file. Some servers treat them as different paths.',
        });
      else {
        const unsure =
          !!alias || (isApp && fromRoot) || (kind === 'link' && !/\.[a-z0-9]{2,7}$/i.test(ref));
        add({
          path,
          line,
          column,
          group,
          level: unsure ? 'Warning' : 'Error',
          title:
            kind === 'import'
              ? 'Unresolved local import'
              : kind === 'link'
                ? 'Local page not found'
                : isApp && fromRoot
                  ? 'Verify the public asset path'
                  : 'Referenced file not found',
          target,
          fix:
            kind === 'import'
              ? 'Check the relative path and filename. Restore the missing module or correct the import.'
              : 'Check the path and letter case. Restore the file, update the reference or verify that your build generates it.',
        });
      }
    },
  };
  progress('Checking pages, imports and assets');
  for (const { path, text } of files) {
    if (text === undefined) continue;
    checked++;
    if (checked % 100 === 0) progress('Checking file ' + checked);
    if (!live) snippets.push(path);
    if (/\.html?$/i.test(path)) {
      pages++;
      stack.add('HTML');
      const result = html(path, text, ctx, live);
      main.push(...result.titles.slice(0, 16));
      snippets.push(result.snippets.join(' ').slice(0, 30000));
      if (result.base) notes.add('Links that depend on a custom HTML base need browser review.');
      if (result.scripted)
        notes.add('Check headings, titles and links added by scripts in a running browser.');
    } else if (code.test(path)) {
      stack.add(/\.[cm]?tsx?$/i.test(path) ? 'TypeScript' : 'JavaScript');
      if (/\.[jt]sx$/i.test(path)) stack.add('JSX');
      if (sources.size >= 650 || codeBytes + text.length > 6500000) {
        notes.add('Compiler coverage is limited to 650 files and 6.5 million characters.');
        checked--;
        continue;
      }
      codeBytes += text.length;
      const sf = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
      sources.set(path, sf);
      checkCode(sf, ctx, snippets, main);
    } else if (/\.(css|scss)$/i.test(path)) {
      stack.add(path.endsWith('.scss') ? 'Sass' : 'CSS');
      css(path, text, ctx);
    } else if (/\.(jsonc?|webmanifest)$/i.test(path)) {
      let obj;
      if (/(?:^|\/)([tj]sconfig(?:[.][\w-]+)?)\.json$|\.jsonc$|^\.vscode\//.test(path)) {
        const config = ts.parseConfigFileTextToJson(path, text);
        if (config.error)
          add({
            path,
            line: config.error.file ? location(config.error.file, config.error.start || 0).line : 1,
            group: 'Code',
            level: 'Error',
            title: 'Invalid configuration syntax',
            fix: 'Review the quotes, commas and brackets near this line.',
          });
        continue;
      }
      try {
        obj = JSON.parse(text);
      } catch (e) {
        const msg = (e as Error).message,
          m = /line (\d+) column (\d+)/.exec(msg);
        add({
          path,
          line: m
            ? +m[1]
            : text.slice(0, Number(/position (\d+)/.exec(msg)?.[1] ?? text.length)).split('\n').length,
          column: m ? +m[2] : undefined,
          group: 'Code',
          level: 'Error',
          title: 'Invalid JSON',
          fix: 'Check for a missing quote or bracket, comments, or a trailing comma. Use double quotes for property names.',
        });
        continue;
      }
      if (/(^|\/)package.json$/.test(path)) {
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
          add({
            path,
            line: 1,
            group: 'Project setup',
            level: 'Error',
            title: 'Package manifest must be an object',
            fix: 'Use a JSON object with the project metadata and scripts.',
          });
          continue;
        }
        scriptChecks(obj, text, path, add);
        if (path === 'package.json') {
          manifest = obj;
          for (const key of ['main', 'module']) {
            const name = obj[key];
            if (
              typeof name === 'string' &&
              name.startsWith('./') &&
              !paths.has(name.slice(2)) &&
              !obj.scripts?.build
            ) {
              add({
                path,
                line: text.slice(0, text.indexOf('"' + key + '"')).split('\n').length,
                level: 'Warning',
                group: 'Project setup',
                title: 'Check the package entry file',
                target: name,
                fix: 'Verify the manifest path and check whether the build creates this entry file.',
              });
            }
          }
        }
        const deps = { ...obj.dependencies, ...obj.devDependencies };
        const frameworks: Record<string, string> = {
          react: 'React',
          next: 'Next.js',
          svelte: 'Svelte',
          vue: 'Vue',
          vite: 'Vite',
          tailwindcss: 'Tailwind CSS',
          astro: 'Astro',
          phaser: 'Phaser',
          three: 'Three.js',
          nuxt: 'Nuxt',
          '@angular/core': 'Angular',
        };
        for (const [dep, title] of Object.entries(frameworks)) if (dep in deps) stack.add(title);
        snippets.push(
          Object.keys(deps).join(' '),
          typeof obj.description === 'string' ? obj.description : ''
        );
        if (!['dev', 'start', 'serve', 'preview'].some((s) => typeof obj.scripts?.[s] === 'string'))
          add({
            path,
            line: 1,
            level: 'Suggestion',
            group: 'Project setup',
            title: 'Document how to start the project',
            fix: 'Add a start command to the README or a development script to package.json if this is a runnable app.',
          });
        if (
          path === 'package.json' &&
          deps.vite &&
          !deps.nuxt &&
          !deps.astro &&
          !paths.has('index.html') &&
          ![...paths].some((p) => /^vite.config\./.test(p))
        )
          add({
            path,
            line: 1,
            level: 'Warning',
            group: 'Project setup',
            title: 'Check the Vite entry page',
            target: 'index.html',
            fix: 'Vite commonly expects index.html at the project root. Check for a custom entry, library mode or another framework first.',
          });
      }
    } else if (/\.(vue|astro|svelte|mdx?)$/i.test(path)) {
      if (!/\.mdx?$/i.test(path)) {
        stack.add(path.split('.').at(-1)!);
        notes.add('Vue, Astro and Svelte files supply project context only.');
      }
      if (!/\.md$/i.test(path) || /^readme\.md$/i.test(path)) snippets.push(text.slice(0, 8000));
    }
  }
  if (manifest && !manifest.workspaces && manifests.length === 1) {
    const declared = new Set([
      manifest.name,
      ...['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'].flatMap((key) =>
        Object.keys(manifest![key] || {})
      ),
    ]);
    for (const [pkg, where] of packageRefs)
      if (!declared.has(pkg))
        add({
          ...where,
          level: 'Warning',
          group: 'Project setup',
          title: 'Imported package is not listed',
          target: pkg,
          fix: 'Check package.json for this direct dependency. Verify any workspace, custom alias or platform-provided module before adding it.',
        });
  }
  if (
    !stack.size &&
    !sources.size &&
    !files.some((x) => x.path.endsWith('.json') && x.text !== undefined)
  )
    throw Error('Select a web project with supported code, pages or configuration files.');
  if (sources.size) {
    progress('Checking syntax and type hints');
    typeChecks(sources, add, notes);
    if (stack.has('TypeScript'))
      notes.add(
        'Type hints cover selected compiler diagnostics without installed libraries or your full project configuration.'
      );
  }
  if (!live && !isApp && !stack.has('HTML') && [...stack].some((x) => ['JSX', 'TypeScript'].includes(x)))
    add({
      level: 'Suggestion',
      group: 'Project setup',
      title: 'Check the project root',
      path: '',
      line: 0,
      fix: 'No root package.json or HTML page was found. If this is a complete app, select the folder that contains its manifest.',
    });
  if (live)
    notes.add(
      'Only the first HTML response was checked. Scripts, linked pages, assets and private source files were not inspected.'
    );
  if (skipped)
    notes.add(
      'Some items were excluded by type, directory, size or encoding. Media checks use filenames and sizes only.'
    );
  if (!live)
    notes.add(
      'Only static paths in the selected files are checked. Generated files, dynamic routes and special aliases may need verification.'
    );
  issues.sort(
    (a, b) =>
      levels.indexOf(a.level) - levels.indexOf(b.level) ||
      a.path.localeCompare(b.path) ||
      a.line - b.line
  );
  return {
    name,
    mode,
    date: new Date().toISOString(),
    checked,
    indexed: files.length,
    overview: {
      ...resources,
      references: refs,
      code: sources.size,
      pages,
      elapsed: Math.round(performance.now() - began),
      ...(live ? { htmlBytes: new TextEncoder().encode(files[0]?.text || '').byteLength } : {}),
    },
    skipped,
    notes: [...notes],
    issues,
    ...classify(snippets, [...stack], main),
  };
}
