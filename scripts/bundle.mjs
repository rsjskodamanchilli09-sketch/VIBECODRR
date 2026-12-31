import { build } from 'esbuild';
import { resolve, join } from 'node:path';
import { mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';

mkdirSync('runtime', { recursive: true });
const shared = {
  bundle: true,
  metafile: true,
  legalComments: 'inline',
  minify: true,
  logLevel: 'warning',
};
const compiled = await Promise.all([
  build({
    ...shared,
    entryPoints: ['apps/inspector/worker.ts'],
    outfile: 'public/inspector-worker.js',
    platform: 'browser',
    format: 'iife',
    target: 'es2022',
  }),
  build({
    ...shared,
    entryPoints: ['apps/local/browser.tsx'],
    outfile: 'runtime/browser.js',
    platform: 'browser',
    format: 'iife',
    target: 'es2022',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    alias: {
      'next/link': resolve('apps/local/links.tsx'),
      'next/navigation': resolve('apps/local/links.tsx'),
    },
  }),
  ...[
    ['apps/local/server.ts', 'start'],
    ['apps/inspector/cli.ts', 'inspect'],
    ['apps/mcp/server.ts', 'mcp'],
  ].map(([input, name]) =>
    build({
      ...shared,
      entryPoints: [input],
      outfile: 'runtime/' + name + '.cjs',
      format: 'cjs',
      platform: 'node',
      target: 'node22',
    })
  ),
]);
const packages = new Set();
for (const result of compiled)
  for (const out of Object.values(result.metafile.outputs)) {
    for (const [file, v] of Object.entries(out.inputs)) {
      if (!v.bytesInOutput || !file.includes('node_modules/')) continue;
      const root = file.match(/^(.+\/)?node_modules\/(?:@[^/]+\/)?[^/]+/);
      if (root) packages.add(root[0]);
    }
  }
let notices = 'Notices for the included JavaScript bundles\n\n';
for (const root of [...packages].sort()) {
  const p = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const licenses = readdirSync(root).filter((f) => /^(license|licence|copying|notice)([.-]|$)/i.test(f));
  notices += '\n--- ' + p.name + ' ' + p.version + ' (' + p.license + ') ---\n\n';
  if (p.name === 'typescript') licenses.push('ThirdPartyNoticeText.txt');
  if (!licenses.length) console.warn('Check license in ' + root);
  for (const name of licenses) notices += readFileSync(join(root, name), 'utf8') + '\n';
}
writeFileSync('runtime/NOTICES.txt', notices);
console.log('Inspector worker, CLI, portable dashboard, local server and MCP server built.');
