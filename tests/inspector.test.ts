import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { intake, safePath } from '../packages/inspector/input';
import { inspect } from '../packages/inspector/engine';
import { findings, exportText, prompt } from '../packages/inspector/report';
import { archive, cleanHTML } from './zip';
import { pageApi, pageURL, publicAddress } from '../packages/inspector/page';
import { assistantApi } from '../packages/assistant/api';
import { ollama } from '../packages/assistant/ollama';
const run = (contents: Record<string, string>) =>
  inspect(
    {
      name: 'fixture',
      files: Object.entries(contents).map(([path, text]) => ({ path, text })),
      skipped: 0,
    },
    'Folder'
  );
const unzip = (b: Buffer) =>
  intake({ mode: 'ZIP', file: new File([new Uint8Array(b)], 'test.zip') }, () => {});
describe('inspection', () => {
  test('clean site passes the supported checks', () => {
    const r = run({ 'index.html': cleanHTML, 'style.css': '/* url(fake.jpg) */' });
    expect(r.issues).toEqual([]);
    expect(r.stack).toContain('HTML');
  });
  test.each([
    ['Streetwear store · Add to cart', 'Clothing store'],
    ['High score · Game over · Player', 'Browser game'],
    ['My portfolio · About me', 'Portfolio'],
  ])('classifies a page using its heading %s', (heading, kind) => {
    const r = run({ 'index.html': cleanHTML.replace('<h1>Welcome', '<h1>' + heading) });
    expect(r.kind).toBe(kind);
    expect(findings(r, r.kind).some((i) => i.level === 'Suggestion')).toBe(true);
  });
  test('portable startup page resolves its real paths and has an accessible heading', () => {
    const files: Record<string, string> = {
      'apps/local/index.html': readFileSync('apps/local/index.html', 'utf8'),
      'app/icon.svg': '',
      'app/styles.css': '',
      'runtime/browser.js': '',
      'public/display.js': '',
    };
    expect(run(files).issues).toEqual([]);
    delete files['runtime/browser.js'];
    expect(run(files).issues).toContainEqual(
      expect.objectContaining({ path: 'apps/local/index.html', target: 'runtime/browser.js' })
    );
  });
  test('a copy request includes each matching result even above 25', () => {
    const r = run({
      'src/lib.js': Array.from({ length: 31 }, (_, i) => "import './part" + i + ".js'").join('\n'),
    });
    const text = prompt(r.kind, r.issues, r);
    expect(text).toContain('31 findings');
    expect(text).toContain('src/part30.js');
    expect(text).toContain('src/lib.js:31');
    expect(text).toContain('untrusted data');
  });
  test('reports include source coordinates and targeted remedies', () => {
    const r = run({
      'src/App.tsx':
        "import { work } from './missing'\nconst thing: number = 'PRIVATE_TEXT'\nconst el=<img src='/one.png'/>",
      'public/one.png': '',
      'src/broken.js': 'const missing = ;',
      'package.json': '{"scripts":{"dev":"start"}}',
    });
    expect(r.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ line: 1, path: 'src/App.tsx', target: 'src/missing' }),
        expect.objectContaining({ line: 2, title: expect.stringContaining('2322') }),
        expect.objectContaining({ path: 'src/broken.js', group: 'Code' }),
        expect.objectContaining({ line: 3, group: 'Accessibility' }),
      ])
    );
    expect(r.issues.some((i) => i.target === 'one.png')).toBe(false);
    for (const result of [
      exportText(r, r.kind, 'json'),
      exportText(r, r.kind, 'md'),
      prompt(r.kind, r.issues),
    ]) {
      expect(result).not.toContain('PRIVATE_TEXT');
      expect(result).toContain('JAS Studios');
    }
  });
  test('case, index modules, alias paths and CSS relative references', () => {
    const r = run({
      'tsconfig.json': '{"compilerOptions":{"paths":{"@/*":["./src/*"]}}}',
      'src/code.ts': "import './ui'\nimport '@/ui/index.js'\nimport './MisCase'\nimport './unknown.ts'",
      'src/ui/index.ts': 'export {}',
      'src/miscase.ts': '',
      'src/styles.css': "/*this is a note*/\n.img{background:url('../public/m.png?build=2')}",
    });
    expect(r.issues.filter((i) => i.group === 'Files').map((x) => x.target)).toEqual([
      'src/unknown.ts',
      'public/m.png',
      'src/miscase.ts',
    ]);
    expect(r.issues.some((i) => i.title.includes('case') && i.level === 'Warning')).toBe(true);
  });
  test('missing dependencies and invalid JSON have useful locations', () => {
    const r = run({
      'package.json': '{"scripts":{"start":"ok"},"dependencies":{"react":"1"}}',
      'src/main.js': "import 'react'\nimport 'fake-ui/button'\nimport 'fs/promises'\nimport 'node:path'",
      'data.json': '{\n  "a": 5,\n}',
    });
    expect(r.issues.find((i) => i.title === 'Invalid JSON')?.line).toBe(3);
    expect(r.issues.filter((i) => i.group === 'Project setup').map((i) => i.target)).toEqual([
      'fake-ui',
    ]);
  });
  test('HTML document and inline scripts are parsed as text', () => {
    const r = run({
      'index.html':
        '<html><body>\n<img src="lost.jpg">\n<a href="#gone">Go</a><input type="email">\n<script>\nconst bad= ;\n</script></body></html>',
    });
    expect(r.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ target: 'lost.jpg', line: 2 }),
        expect.objectContaining({ group: 'Navigation', line: 3 }),
        expect.objectContaining({ group: 'Code', line: 5 }),
        expect.objectContaining({ group: 'Accessibility', line: 3 }),
      ])
    );
  });
  test('empty or degenerate text and corrupt archives produce feedback', async () => {
    await expect(unzip(Buffer.from('x'))).rejects.toThrow(/ZIP/);
    await expect(unzip(archive([['bad.bin', 'x']]))).rejects.toThrow(/source/);
    await expect(
      unzip(
        archive([
          ['p/file.js', 'abc'],
          ['p/file.js', 'def'],
        ])
      )
    ).rejects.toThrow(/Duplicate/);
    const b = archive([['x.js', '123']], 0);
    b[34] ^= 1;
    await expect(unzip(b)).rejects.toThrow(/read/);
    for (const name of ['/oops', 'a/../b', 'C:\\tmp\\project', 'a/./b'])
      expect(() => safePath(name)).toThrow(/path/);
  });
  test.each([8, 0])('reads ZIP method %s and excludes environment files and deps', async (method) => {
    const r = await unzip(
      archive(
        [
          ['project/index.html', cleanHTML],
          ['project/assets/వెబ్.png', 'abc'],
          ['project/.env.local', 'PRIVATE'],
          ['project/node_modules/lib/test.js', 'abc'],
          ['project/credentials.json', 'stuff'],
        ],
        method
      )
    );
    expect(r.skipped).toBe(3);
    expect(r.files).toEqual([
      { path: 'index.html', text: cleanHTML, size: Buffer.byteLength(cleanHTML) },
      { path: 'assets/వెబ్.png', size: 3 },
    ]);
    expect(inspect(r, 'ZIP').issues).toEqual([]);
  });
  test('per-file text limit and archive size mismatch', async () => {
    const big = await unzip(
      archive([
        ['project/index.html', cleanHTML],
        ['project/large.js', 'a'.repeat(1048577)],
      ])
    );
    expect(big.skipped).toBe(1);
    const b = archive([['file.js', 'abc'.repeat(100)]]);
    b.writeUInt32LE(2, b.readUInt32LE(b.length - 6) + 24);
    await expect(unzip(b)).rejects.toThrow();
  });
});
const host = '127.0.0.1:3333',
  post = (data: object) =>
    new Request('http://' + host + '/api/page', {
      method: 'POST',
      headers: {
        host,
        'Content-Type': 'application/json',
        'X-VC-Workspace': '1',
        origin: 'http://' + host,
      },
      body: JSON.stringify(data),
    });
describe('page scope and optional coach', () => {
  test('only public HTTPS, no private IPs, credentials or fragments', () => {
    for (const s of [
      'http://example.com',
      'https://127.0.0.1',
      'https://[::1]',
      'https://localhost',
      'https://u@host.net',
      'https://host.net:8000',
      'https://host.net?a=b',
      'https://host.net/#abc',
    ])
      expect(() => pageURL(s)).toThrow();
    for (const ip of [
      '127.0.0.1',
      '10.1.2.3',
      '192.168.0.2',
      '169.254.0.1',
      'fe80::1',
      '::1',
      '::ffff:127.0.0.1',
      '0.0.0.0',
      '2001:db8::1',
    ])
      expect(publicAddress(ip)).toBe(false);
  });
  test('one opt-in page, no linked requests, and mixed addresses fail closed', async () => {
    const ask = { url: 'https://example.com/my-doc', authorized: true };
    const address = { family: 4, address: '93.184.216.34' };
    const calls: string[] = [];
    const api = pageApi(
      [host],
      async () => [address],
      async (u, ip) => {
        expect(ip).toEqual(address);
        calls.push(u.pathname);
        return '<h1>Title</h1><a href="missing.html">More</a>';
      }
    );
    expect((await api(post({ ...ask, authorized: false }))).status).toBe(400);
    const r = await api(post(ask));
    expect(r.status).toBe(200);
    const data = await r.json();
    const report = inspect(
      { name: data.name, files: [{ path: 'page.html', text: data.text }], skipped: 0 },
      'Live page'
    );
    expect(report.issues.some((i) => i.group === 'Page essentials')).toBe(true);
    expect(report.issues.some((i) => i.target)).toBe(false);
    const denied = pageApi(
      [host],
      async () => [address, { address: '10.0.0.1', family: 4 }],
      async () => {
        calls.push('wrong');
        return '';
      }
    );
    expect((await denied(post(ask))).status).toBe(400);
    expect(calls).toEqual(['/my-doc']);
  });
  test('Ollama coach uses fixed categories only', async () => {
    const allow = { kind: 'coach', category: 'Browser game', group: 'Files' };
    const provider = ollama(async (_, options) => {
      expect(JSON.parse(String(options.body)).prompt).toContain('Browser game');
      return Response.json({ done: true, response: 'Check the entry point.' });
    });
    const api = assistantApi([host], provider);
    expect((await api(post({ ...allow, text: 'private' }))).status).toBe(400);
    expect((await api(post({ ...allow, category: 'custom' }))).status).toBe(400);
    expect((await (await api(post(allow))).json()).text).toBe('Check the entry point.');
  });
});

test('headings outweigh unrelated examples and library JSX yields no invented type errors', () => {
  const report = run({
    'src/About.tsx': "import C from './ui'\nconst About=()=> <C><h1>My design portfolio</h1></C>",
    'src/ui.tsx':
      'export default function C(props: {children: unknown}){return <section>{props.children}</section>}',
    'src/samples.ts': "export const demo = 'phaser highscore gameover lives player respawn' ",
  });
  expect(report.kind).toBe('Portfolio');
  expect(report.issues.some((i) => i.group === 'Code')).toBe(false);
});
test('an app with custom public paths produces a verification warning', () => {
  const report = run({
    'package.json': '{"scripts":{"dev":"vite"}}',
    'index.html': cleanHTML + '<script src="/runtime.js"></script>',
  });
  expect(report.issues).toContainEqual(
    expect.objectContaining({ target: 'runtime.js', level: 'Warning' })
  );
});

describe('release checks', () => {
  test('reports an unreachable statement, a missing build task and conflicting lockfiles', () => {
    const r = run({
      'index.html': cleanHTML,
      'package.json': JSON.stringify({
        scripts: { dev: 'serve', build: 'npm run assets && npm run dev' },
      }),
      'pnpm-lock.yaml': '',
      'package-lock.json': '{}',
      'src/task.ts': 'function work(){return 3; doNext();}',
    });
    expect(r.issues.map((x) => x.title)).toEqual(
      expect.arrayContaining([
        'Multiple package manager lockfiles',
        'Statement after return or throw',
        'Script calls a missing npm task',
      ])
    );
    expect(r.issues.filter((x) => x.title.includes('npm task')).map((x) => x.target)).toEqual([
      'assets',
    ]);
  });
  test('distinguishes privacy and accessibility from missing resources and suppresses personal values', () => {
    const html = cleanHTML.replace(
      '</body>',
      '<h3>Next</h3><form><input name="address" type="email" aria-label="Mail" value="PRIVATE-DATA"></form><iframe></iframe><p aria-labelledby="gone">Hello</p></body>'
    );
    const r = run({ 'index.html': html });
    expect(r.issues.map((i) => i.title)).toEqual(
      expect.arrayContaining([
        'Heading level skipped',
        'Review personal data in a GET form',
        'Frame needs a title',
        'Accessibility label target is missing',
      ])
    );
    expect(exportText(r, r.kind, 'json')).not.toContain('PRIVATE-DATA');
    expect(
      run({ 'index.html': html.replace('<form>', '<form method="post">') }).issues.some(
        (i) => i.group === 'Privacy'
      )
    ).toBe(false);
  });
  test('measures assets without reading media bodies', async () => {
    const input = await intake(
      {
        mode: 'Folder',
        files: [
          { path: 'site/index.html', file: new File([cleanHTML], 'index.html') },
          ...[0, 1512000].map((size) => ({
            path: 'site/' + size + '.png',
            file: {
              size,
              arrayBuffer: async () => {
                throw Error('File read');
              },
            },
          })),
        ],
      },
      () => {}
    );
    const r = inspect(input, 'Folder');
    expect(r.overview).toMatchObject({ media: 2, bytes: 1512000, largest: { path: '1512000.png' } });
    expect(r.issues.map((x) => x.group)).toEqual(['Files', 'Performance']);
  });
  test('free subdomains are valid public address formats', () => {
    for (const host of [
      'a.netlify.app',
      'my-app.vercel.app',
      'sample.github.io',
      'project.web.app',
      'sample.pages.dev',
    ])
      expect(pageURL('https://' + host).hostname).toBe(host);
  });
  test('exports distinguish unchecked items and user decisions', () => {
    const r = run({ 'index.html': cleanHTML });
    const saved = JSON.parse(exportText(r, r.kind, 'json', ['Needs work']));
    expect(saved.manualReview[0].state).toBe('Needs work');
    expect(saved.manualReview[1].state).toBe('Unchecked');
    expect(saved.issues).toEqual([]);
  });
});
