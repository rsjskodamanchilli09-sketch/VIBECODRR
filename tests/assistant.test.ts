import { test, expect } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { decisionCode, summary, blankItems } from '../packages/shared/review';
import { importReport, pack, unpack, openItems, handoffPrompt } from '../packages/shared/decisions';
import { assistantApi } from '../packages/assistant/api';
import { ollama, prompt, model } from '../packages/assistant/ollama';
import { Workspace } from '../packages/storage/repository';
import { resolve } from 'node:path';
const code = 'PCFSFPCCFSPP';
const report = () => ({
  source: 'Manual review',
  version: 1,
  project: 'PrivateAlias',
  items: unpack(code)
    .reverse()
    .map((t) => ({ ...t, guide: 'PrivateText', title: 'PrivateLabel' })),
});
const host = '127.0.0.1:3333';
const req = (data: unknown, extra = {}) =>
  new Request('http://' + host + '/api/assistant', {
    method: 'POST',
    headers: {
      host,
      origin: 'http://' + host,
      'Content-Type': 'application/json',
      'X-VC-Workspace': '1',
      ...extra,
    },
    body: JSON.stringify(data),
  });
const explanation = { kind: 'explain', code, focus: 'summary' };
test('report import preserves only twelve known decisions in canonical order', () => {
  expect(importReport(report())).toBe(code);
  expect(pack(blankItems())).toBe('P'.repeat(12));
  expect(summary(unpack(code))).toMatchObject({ pending: 4, confirmed: 3, followup: 3, skipped: 2 });
  expect(unpack(importReport(report()))[0].title).toBe('Assign a release owner');
  expect(openItems(code).map((i) => i.state)).toEqual([
    'followup',
    'followup',
    'followup',
    'pending',
    'pending',
    'pending',
    'pending',
  ]);
  expect(handoffPrompt(code)).not.toContain('Private');
});
test('report rejects missing, repeated, foreign or extra decisions and invalid states', () => {
  for (const bad of [null, {}, [], true, '', 'P'.repeat(11) + '\n', 'P'.repeat(13), 'X'.repeat(12)])
    expect(decisionCode.safeParse(bad).success).toBe(false);
  const original = report();
  for (const change of [
    { source: 'other' },
    { version: 2 },
    { items: [] },
    { items: [...original.items, original.items[0]] },
    { items: original.items.map((x) => ({ ...x, id: 'owner' })) },
    { items: original.items.map((x) => ({ ...x, state: 'unknown' })) },
  ])
    expect(() => importReport({ ...original, ...change })).toThrow();
});
test('snapshot deletion is limited to the selected project', () => {
  const db = new Workspace(':memory:');
  try {
    const id = db.apply({ kind: 'import', name: 'Example', release: 'A', decisions: code });
    db.apply({ kind: 'snapshot', id, revision: 0 });
    const snapshot = db.all()[0].history[0].id;
    const other = db.apply({ kind: 'create', name: 'Other', release: 'B' });
    expect(() => db.apply({ kind: 'removeSnapshot', id: other, revision: 0, snapshot })).toThrow();
    expect(pack(db.all().find((p) => p.id === id)!.history[0].items)).toBe(code);
    db.apply({ kind: 'removeSnapshot', id, revision: 1, snapshot });
    expect(db.all().find((p) => p.id === id)!.history).toHaveLength(0);
  } finally {
    db.close();
  }
});
test('model prompts use built-in text, human decisions and no imported labels', () => {
  const parsed = importReport(report());
  expect(prompt(parsed, 'summary')).not.toContain('Private');
  expect(prompt(parsed, 'summary')).toContain(openItems(parsed)[0].title);
  expect(prompt(parsed, 'summary')).not.toMatch(
    /pending|followup|confirmed|skipped|Private|counts?\s*:/
  );
  expect(prompt('C'.repeat(12), 'summary')).toContain('completed checklist');
  expect(prompt('P'.repeat(12), 'rollback')).toBe(prompt('S'.repeat(12), 'rollback'));
  for (const item of unpack(parsed)) expect(prompt(parsed, item.id)).toContain(item.guide);
  expect(() => prompt(code, 'random input')).toThrow();
});
test('Ollama receives only fixed local parameters and does not follow redirects', async () => {
  const seen: string[] = [];
  const provider = ollama(async (url, options) => {
    seen.push(url);
    expect(options.redirect).toBe('error');
    expect(options.signal).toBeTruthy();
    if (options.method === 'GET')
      return Response.json({ models: [{ name: model }, { name: 'PrivateModel' }] });
    const body = JSON.parse(String(options.body));
    expect(body.stream).toBe(false);
    expect(body.model).toBe('qwen2.5:1.5b');
    expect(body.prompt).toBe(prompt(code, 'owner'));
    return Response.json({ done: true, response: ' Review draft. ', done_reason: 'length' });
  });
  expect(await provider.installed()).toBe(true);
  expect(await provider.explain(code, 'owner')).toEqual({
    model,
    text: 'Review draft.',
    truncated: true,
  });
  expect(seen).toEqual(['http://127.0.0.1:11434/api/tags', 'http://127.0.0.1:11434/api/generate']);
});
test('model and input errors cannot return raw response text', async () => {
  for (const fake of [
    async () => new Response('Private data', { status: 404 }),
    async () => Response.json({ done: false, response: 'Private message' }),
    async () => Response.json({ done: true, response: 'x'.repeat(69000) }),
    async () => Response.json({ done: true, response: ' ' }),
    async () => new Response('Invalid JSON'),
    async () => {
      throw Error('Private stack');
    },
  ]) {
    const handler = assistantApi([host], ollama(fake));
    const res = await handler(req(explanation));
    expect(res.status).toBe(503);
    expect(await res.text()).not.toContain('Private');
  }
});
test('same-origin JSON guard and strict field list reject non-workspace requests before provider access', async () => {
  let calls = 0;
  const handler = assistantApi(
    [host],
    ollama(async () => {
      calls++;
      return Response.json({});
    })
  );
  for (const bad of [
    { origin: 'null' },
    { host: 'localhost:7777' },
    { 'X-VC-Workspace': '0' },
    { 'sec-fetch-site': 'cross-site' },
  ])
    expect((await handler(req(explanation, bad))).status).toBe(403);
  for (const data of [
    { ...explanation, url: 'other' },
    { ...explanation, focus: 'free text' },
    { ...explanation, code: 'BAD' },
    { kind: 'config', code, extra: 0 },
    { kind: 'check', value: 1 },
  ])
    expect((await handler(req(data))).status).toBe(400);
  expect((await handler(req({ data: 'x'.repeat(4400) }))).status).toBe(413);
  expect(calls).toBe(0);
});
test('one generation at a time, followed by a short cooldown', async () => {
  let finish!: () => void,
    begin!: () => void,
    now = 10;
  const started = new Promise<void>((r) => {
    begin = r;
  });
  const wait = new Promise<void>((r) => {
    finish = r;
  });
  const provider = ollama(async () => {
    begin();
    await wait;
    return Response.json({ response: 'ok', done: true });
  });
  const handler = assistantApi([host], provider, () => now);
  const first = handler(req(explanation));
  await started;
  expect((await handler(req(explanation))).status).toBe(429);
  finish();
  expect((await first).status).toBe(200);
  expect((await handler(req(explanation))).status).toBe(429);
  now += 3000;
  expect((await handler(req(explanation))).status).toBe(200);
});
test('MCP configuration runs via SDK and reports only the approved snapshot', async () => {
  const handler = assistantApi([host]);
  const out = await handler(req({ kind: 'config', code }));
  const cfg = (await out.json()).mcpServers.vibecodrr;
  expect(cfg.args).toEqual([resolve('runtime/mcp.cjs'), 'VC1-' + code]);
  const client = new Client({ name: 'vibecodrr-check', version: '0.2.0' });
  try {
    await client.connect(new StdioClientTransport(cfg));
    const tools = (await client.listTools()).tools;
    expect(tools).toHaveLength(3);
    for (const tool of tools) {
      expect(tool.annotations?.readOnlyHint).toBe(true);
      const result = await client.callTool({ name: tool.name, arguments: {} });
      expect(result.isError).not.toBe(true);
      expect(JSON.stringify(result)).not.toContain('PrivateAlias');
    }
    const denied = await client.callTool({ name: 'vibecodrr_summary', arguments: { extra: 'discard' } });
    expect(denied.isError).toBe(true);
  } finally {
    await client.close();
  }
}, 15000);
