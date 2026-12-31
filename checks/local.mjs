// Portable end-to-end checks. Only Node built-ins and the bundled runtime are needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
const entry = fileURLToPath(new URL('../runtime/start.cjs', import.meta.url));
const mcp = fileURLToPath(new URL('../runtime/mcp.cjs', import.meta.url));
async function start(dir) {
  const proc = spawn(process.execPath, [entry], {
    env: { ...process.env, PORT: '0', VC_DATA_DIR: dir },
    cwd: tmpdir(),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const origin = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      proc.kill();
      reject(Error('Start timed out'));
    }, 12000);
    const fail = () => {
      clearTimeout(timeout);
      reject(Error('Server exited early. Check the Node version.'));
    };
    proc.once('exit', fail);
    proc.once('error', fail);
    let text = '';
    proc.stdout.on('data', (chunk) => {
      text += chunk;
      const found = text.match(/http:\/\/127\.0\.0\.1:\d+\//);
      if (!found) return;
      clearTimeout(timeout);
      proc.off('exit', fail);
      resolve(found[0].slice(0, -1));
    });
  });
  const headers = { 'X-VC-Workspace': '1', origin, 'Content-Type': 'application/json' };
  const post = (data, path = 'workspace', extra = {}) =>
    fetch(origin + '/api/' + path, {
      headers: { ...headers, ...extra },
      method: 'POST',
      body: JSON.stringify(data),
    });
  const read = async () => (await (await fetch(origin + '/api/workspace', { headers })).json()).projects;
  const close = async () => {
    if (proc.exitCode !== null || proc.signalCode) return;
    const stopped = once(proc, 'exit');
    proc.kill();
    await stopped;
  };
  return { origin, post, read, close };
}
function temporary(t) {
  const dir = mkdtempSync(join(tmpdir(), 'VIBECODRR test '));
  const pending = [];
  t.after(async () => {
    for (const server of pending) await server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  return async () => {
    const server = await start(dir);
    pending.push(server);
    return server;
  };
}
const code = 'CFPSFPSCFSPP';
test('Local build starts from outside its own folder and serves only app assets', async (t) => {
  const srv = await temporary(t)();
  for (const page of [
    '/',
    '/tools?view=headers',
    '/workspace',
    '/guide',
    '/about',
    '/runtime/browser.js',
    '/inspector-worker.js',
    '/app/styles.css',
    '/app/icon.svg',
    '/fonts/DMSans_400Regular.ttf',
  ]) {
    const response = await fetch(srv.origin + page);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-security-policy'), /connect-src 'self'/);
    assert.ok((await response.arrayBuffer()).byteLength > 80);
  }
  assert.equal((await fetch(srv.origin + '/.data/workspace.sqlite')).status, 404);
  assert.equal((await fetch(srv.origin + '/api/workspace')).status, 403);
  assert.equal((await srv.post({ kind: 'check' }, 'assistant', { origin: 'null' })).status, 403);
  assert.equal((await srv.post({ url: 'https://localhost/', authorized: true }, 'page')).status, 400);
  assert.equal((await srv.post({ name: 'X'.repeat(5000) })).status, 413);
  assert.equal((await srv.post({ kind: 'explain', code, focus: 'other' }, 'assistant')).status, 400);
});
test('Import, snapshot, restart, compare, delete and stale edits use disposable SQLite', async (t) => {
  const launch = temporary(t),
    a = await launch();
  const resp = await a.post({ kind: 'import', name: 'Example', release: 'v1', decisions: code });
  assert.equal(resp.status, 200);
  const id = (await resp.json()).selected;
  assert.equal((await a.post({ kind: 'snapshot', id, revision: 0 })).status, 200);
  assert.equal((await a.post({ kind: 'snapshot', id, revision: 0 })).status, 409);
  await a.close();
  const b = await launch();
  const p = (await b.read())[0];
  assert.equal(p.history[0].items[0].state, 'confirmed');
  assert.equal(
    (await b.post({ kind: 'decide', id, revision: 1, item: 'owner', state: 'followup' })).status,
    200
  );
  assert.equal((await b.read())[0].items[0].state, 'followup');
  assert.equal((await b.read())[0].history[0].items[0].state, 'confirmed');
  assert.equal(
    (await b.post({ kind: 'removeSnapshot', id, revision: 2, snapshot: p.history[0].id })).status,
    200
  );
  assert.equal((await b.read())[0].history.length, 0);
  assert.equal((await b.post({ kind: 'delete', id, revision: 3 })).status, 200);
  assert.deepEqual(await b.read(), []);
});
test('Generated MCP command starts a real child process and all three tools respond', async (t) => {
  const app = await temporary(t)();
  const entry = (await (await app.post({ kind: 'config', code }, 'assistant')).json()).mcpServers
    .vibecodrr;
  assert.equal(entry.command, process.execPath);
  assert.deepEqual(entry.args, [mcp, 'VC1-' + code]);
  await app.close();
  const names = ['vibecodrr_summary', 'vibecodrr_next_steps', 'vibecodrr_handoff'];
  const frames = [
    {
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-11-25',
        capabilities: {},
        clientInfo: { name: 'local-tests', version: '3.0.0' },
      },
    },
    { method: 'notifications/initialized' },
    { id: 2, method: 'tools/list' },
    ...names.map((name, i) => ({ id: 3 + i, method: 'tools/call', params: { name, arguments: {} } })),
  ];
  const input = frames.map((x) => JSON.stringify({ jsonrpc: '2.0', ...x }) + '\n').join('');
  const run = spawnSync(entry.command, entry.args, { input, encoding: 'utf8', timeout: 10000 });
  assert.equal(run.status, 0, run.stderr.slice(-450));
  const answers = run.stdout
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
    .sort((a, b) => a.id - b.id);
  assert.equal(answers.length, 5);
  assert.deepEqual(answers[1].result.tools.map((tool) => tool.name).sort(), names.sort());
  assert.ok(answers[1].result.tools.every((tool) => tool.annotations.readOnlyHint));
  const results = answers.slice(2).map((x) => x.result.content[0].text);
  assert.equal(JSON.parse(results[0]).counts.confirmed, 2);
  assert.equal(JSON.parse(results[1]).open[0].state, 'followup');
  assert.match(results[2], /Help me plan/);
});

test('portable CLI works from a path with spaces and writes only to stdout', async (t) => {
  const { writeFileSync, readdirSync } = await import('node:fs');
  const folder = mkdtempSync(join(tmpdir(), 'JAS CLI '));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const cli = fileURLToPath(new URL('../runtime/inspect.cjs', import.meta.url));
  const run = () =>
    spawnSync(process.execPath, [cli, folder, '--json'], { encoding: 'utf8', timeout: 20000 });
  writeFileSync(join(folder, 'app.js'), "import './absent.js'");
  const first = run();
  assert.equal(first.status, 1, first.stderr);
  assert.equal(JSON.parse(first.stdout).issues[0].target, 'absent.js');
  writeFileSync(join(folder, 'absent.js'), 'export {};');
  const next = run();
  assert.equal(next.status, 0, next.stderr);
  assert.equal(JSON.parse(next.stdout).issues.length, 0);
  assert.equal(readdirSync(folder).length, 2);
});
