import { test, expect, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Workspace } from '../packages/storage/repository';
import { compare, summary, blankItems, command } from '../packages/shared/review';
import { api } from '../packages/storage/api';
let workspace: Workspace | undefined;
afterEach(() => {
  workspace?.close();
  workspace = undefined;
});
const fresh = () => (workspace = new Workspace(':memory:'));
const make = { kind: 'create', name: 'Project One', release: 'v1.0' };
test('empty review shows pending and no implied result', () => {
  expect(summary(blankItems())).toMatchObject({ answered: 0, confirmed: 0, pending: 12, percent: 0 });
  expect(summary([]).percent).toBe(0);
});
test('rejects blank, unbounded, extra, and unknown fields', () => {
  for (const x of [
    { ...make, name: ' ' },
    { ...make, release: 'x'.repeat(29) },
    { ...make, name: 'x'.repeat(45) },
    { ...make, code: 'anything' },
    { ...make, kind: 'hello' },
  ])
    expect(command.safeParse(x).success).toBe(false);
});
test('project name is unique and revision prevents lost updates', () => {
  const db = fresh();
  const id = db.apply(make);
  expect(() => db.apply({ ...make, name: 'project ONE' })).toThrow(/already/);
  db.apply({ kind: 'rename', id, revision: 0, name: 'New name', release: 'v2' });
  expect(() => db.apply({ kind: 'delete', id, revision: 0 })).toThrow(/Another tab/);
  expect(db.all()[0].name).toBe('New name');
});
test('immutable snapshots compare changes and survive a fresh release', () => {
  const db = fresh(),
    id = db.apply(make);
  db.apply({ kind: 'snapshot', id, revision: 0 });
  db.apply({ kind: 'decide', id, revision: 1, item: 'owner', state: 'followup' });
  db.apply({ kind: 'snapshot', id, revision: 2 });
  db.apply({ kind: 'restart', id, revision: 3, release: 'v1.2' });
  const p = db.all()[0],
    [a, b] = p.history;
  expect(summary(p.items).answered).toBe(0);
  expect(summary(a.items)).toMatchObject({ followup: 1, confirmed: 0, answered: 1 });
  expect(compare(a, b)).toMatchObject([{ from: 'pending', to: 'followup' }]);
  expect(compare(a, a)).toHaveLength(0);
  expect(() => compare(a, { ...b, projectId: 'different' })).toThrow(/one project/);
});
test('disk data reopens and deleting a project removes only its records', () => {
  const dir = mkdtempSync(join(tmpdir(), 'jas-review-')),
    file = join(dir, 'data.sqlite');
  let db = new Workspace(file);
  try {
    const id = db.apply(make);
    db.apply({ kind: 'snapshot', id, revision: 0 });
    db.apply({ ...make, name: 'Second' });
    db.close();
    db = new Workspace(file);
    expect(db.all().find((p) => p.id === id)?.history.length).toBe(1);
    db.apply({ kind: 'delete', id, revision: 1 });
    expect(db.all().map((p) => p.name)).toEqual(['Second']);
    expect(() => db.apply({ kind: 'delete', id, revision: 1 })).toThrow(/no longer/);
  } finally {
    db.close();
    rmSync(dir, { recursive: true });
  }
});
const host = '127.0.0.1:3000';
const makeRequest = (body = JSON.stringify(make), extra = {}, method = 'POST') =>
  new Request('http://' + host + '/api/workspace', {
    method,
    headers: {
      host,
      'x-vc-workspace': '1',
      'content-type': 'application/json',
      origin: 'http://' + host,
      ...extra,
    },
    body: method === 'GET' ? undefined : body,
  });
test('API valid command, read and response caching', async () => {
  const db = fresh(),
    handler = api(() => db, [host]);
  const response = await handler(makeRequest());
  expect(response.status).toBe(200);
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect((await (await handler(makeRequest('', {}, 'GET'))).json()).projects[0].name).toBe(make.name);
});
test('wrong origins and non-app requests do not open storage', async () => {
  let opened = 0;
  const handler = api(() => {
    opened++;
    return fresh();
  }, [host]);
  for (const h of [
    { host: 'other.example' },
    { origin: 'null' },
    { origin: 'https://example.org' },
    { 'x-vc-workspace': '' },
    { 'sec-fetch-site': 'cross-site' },
  ])
    expect((await handler(makeRequest(undefined, h))).status).toBe(403);
  expect(opened).toBe(0);
});
test('bounded JSON and strict action fingerprints', async () => {
  const db = fresh(),
    handler = api(() => db, [host]);
  for (const [body, h, code] of [
    ['x'.repeat(4097), {}, 413],
    ['{}', { 'content-type': 'text/plain' }, 415],
    ['{', {}, 400],
    ['null', {}, 400],
    ['{}', {}, 400],
  ] as const)
    expect((await handler(makeRequest(body, h))).status).toBe(code);
  expect(db.all()).toHaveLength(0);
});
test('rate limit renews after one minute', async () => {
  let time = 1;
  const db = fresh(),
    handler = api(
      () => db,
      [host],
      () => time
    );
  for (let i = 0; i < 240; i++) await handler(makeRequest('', {}, 'GET'));
  expect((await handler(makeRequest())).status).toBe(429);
  time += 60001;
  expect((await handler(makeRequest())).status).toBe(200);
});
test('local development accepts changing loopback ports but not foreign origins', async () => {
  const db = fresh(),
    handler = api(() => db);
  const name = '127.0.0.1:4173';
  expect((await handler(makeRequest(undefined, { host: name, origin: 'http://' + name }))).status).toBe(
    200
  );
  for (const [h, o] of [
    ['localhost:4173', 'http://127.0.0.1:4173'],
    ['example.com:4173', 'http://example.com:4173'],
    ['localhost:65536', 'http://localhost:65536'],
  ])
    expect((await handler(makeRequest(undefined, { host: h, origin: o }))).status).toBe(403);
});
test('switch release preserves a changed draft once', () => {
  const db = fresh(),
    id = db.apply(make);
  db.apply({ kind: 'decide', id, revision: 0, item: 'data', state: 'confirmed' });
  db.apply({ kind: 'restart', id, revision: 1, release: 'v2.0' });
  expect(db.all()[0].history[0].release).toBe('v1.0');
  expect(db.all()[0].history[0].items[2].state).toBe('confirmed');
  expect(db.all()[0].items[2].state).toBe('pending');
  db.apply({ kind: 'restart', id, revision: 2, release: 'v3.0' });
  expect(db.all()[0].history).toHaveLength(1);
});
