import { pageApi } from '../../packages/inspector/page';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { api } from '../../packages/storage/api';
import { workspace } from '../../packages/storage/repository';
import { assistantApi } from '../../packages/assistant/api';

const [major, minor] = process.versions.node.split('.').map(Number);
if (!(major >= 24 || (major === 22 && minor >= 13))) {
  console.error('Use Node.js 22.13+ in the 22 series or 24+.');
  process.exit(1);
}
process.chdir(resolve(__dirname, '..'));
const assets = new Map<string, { mime: string; body: Buffer }>();
function resource(path: string, local: string, mime: string) {
  assets.set(path, { body: readFileSync(local), mime });
}
resource('/', 'apps/local/index.html', 'text/html; charset=utf-8');
for (const path of ['/about', '/tools', '/guide', '/workspace']) assets.set(path, assets.get('/')!);
resource('/runtime/browser.js', 'runtime/browser.js', 'text/javascript; charset=utf-8');
resource('/inspector-worker.js', 'public/inspector-worker.js', 'text/javascript; charset=utf-8');
resource('/display.js', 'public/display.js', 'text/javascript; charset=utf-8');
for (const file of ['Manrope.woff2', 'Newsreader.woff2'])
  resource('/fonts/' + file, 'public/fonts/' + file, 'font/woff2');
resource('/app/icon.svg', 'app/icon.svg', 'image/svg+xml');
resource('/app/styles.css', 'app/styles.css', 'text/css; charset=utf-8');
for (const f of ['DMSans_400Regular.ttf', 'DMSans_700Bold.ttf', 'SpaceGrotesk_700Bold.ttf'])
  resource('/fonts/' + f, 'public/fonts/' + f, 'font/ttf');
const hosts: string[] = [];
const review = api(workspace, hosts),
  assistant = assistantApi(hosts),
  page = pageApi(hosts);
const server = createServer(
  { maxHeaderSize: 8192, requestTimeout: 15000, headersTimeout: 10000 },
  async (req, res) => {
    const host = req.headers.host || '',
      path = req.url?.split('?')[0] || '';
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
    );
    const fail = (status: number, error: string) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error }));
    };
    try {
      if (!hosts.includes(host)) return fail(403, 'Use the local address printed at startup.');
      if (path === '/api/workspace' || path === '/api/assistant' || path === '/api/page') {
        if (req.method !== 'GET' && req.method !== 'POST') return fail(405, 'Unsupported method.');
        const headers = new Headers();
        for (const [key, value] of Object.entries(req.headers))
          if (typeof value === 'string') headers.set(key, value);
        let body: string | undefined;
        if (req.method === 'POST') {
          if (Number(req.headers['content-length']) > 4096)
            return fail(413, 'Request exceeds the local limit.');
          let total = 0;
          const parts: Buffer[] = [];
          for await (const part of req) {
            total += part.length;
            if (total > 4096) return fail(413, 'Request exceeds the local limit.');
            parts.push(part);
          }
          try {
            body = new TextDecoder('utf8', { fatal: true }).decode(Buffer.concat(parts));
          } catch {
            return fail(400, 'Use UTF-8 JSON.');
          }
        }
        const request = new Request('http://' + host + path, { method: req.method, headers, body });
        const out = await (path === '/api/workspace' ? review : path === '/api/page' ? page : assistant)(
          request
        );
        res.writeHead(out.status, Object.fromEntries(out.headers.entries()));
        res.end(Buffer.from(await out.arrayBuffer()));
        return;
      }
      const file = assets.get(path);
      if (!file) return fail(404, 'Page not available.');
      if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405, 'Unsupported method.');
      res.writeHead(200, { 'content-type': file.mime });
      res.end(req.method === 'HEAD' ? undefined : file.body);
    } catch {
      if (!res.headersSent) fail(500, 'This request could not be completed.');
      else res.end();
    }
  }
);
let port = Number(process.env.PORT ?? 3000);
if (!Number.isSafeInteger(port) || port < 0 || port > 65535) throw Error('Invalid PORT.');
server.maxConnections = 48;
function listen() {
  server.listen(port, '127.0.0.1');
}
server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE' && port !== 0 && !process.env.PORT) {
    port = 0;
    listen();
    return;
  }
  console.error('The local server could not start. Close other copies or choose a different PORT.');
  process.exitCode = 1;
});
server.once('listening', () => {
  const bound = server.address();
  if (!bound || typeof bound === 'string') throw Error('Unexpected address.');
  hosts.push('127.0.0.1:' + bound.port, 'localhost:' + bound.port);
  const url = 'http://' + hosts[0] + '/';
  console.log(
    '\n  VIBECODRR  /  JAS Studios\n\n  ' + url + '\n\n  Keep this window open. Press Ctrl+C to stop.\n'
  );
  if (process.platform === 'win32' && process.argv.includes('--open') && process.env.SystemRoot) {
    const program = join(process.env.SystemRoot, 'System32', 'rundll32.exe');
    const child = spawn(program, ['url.dll,FileProtocolHandler', url], {
      windowsHide: true,
      stdio: 'ignore',
    });
    child.on('error', () => console.log('Open the URL above in your browser.'));
    child.unref();
  }
});
function stop() {
  server.close(() => {
    (globalThis as typeof globalThis & { jasWorkspace?: { close: () => void } }).jasWorkspace?.close();
  });
  server.closeAllConnections();
}
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
listen();
