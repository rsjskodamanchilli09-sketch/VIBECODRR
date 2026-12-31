import { test, expect } from 'vitest';
import { defaultPolicy, makePolicy, defaultHeaders, makeHeaders } from '../packages/tools/config';

test('owner default gates both old and new row ownership', () => {
  const r = makePolicy(defaultPolicy);
  expect(r.ok).toBe(true);
  if (!r.ok) throw Error();
  expect(r.text).toContain('enable row level security;');
  expect(r.text).toContain('grant select, insert, update on table public."notes" to authenticated;');
  expect(r.text.match(/with check/g)).toHaveLength(2);
  expect(r.text.match(/using \(/g)).toHaveLength(2);
  expect(r.text).not.toContain('for delete');
  expect(r.text).not.toContain('using (true)');
});
test('public visibility requires explicit confirmation and grants read only to visitors', () => {
  const publicRead = { ...defaultPolicy, read: 'public' };
  expect(makePolicy(publicRead).ok).toBe(false);
  const r = makePolicy({ ...publicRead, publicAcknowledged: true });
  if (!r.ok) throw Error();
  expect(r.text).toContain('grant select on table public."notes" to anon;');
  expect(r.text).toContain('for update to authenticated');
  expect(r.text).toContain('PUBLIC READ');
});
test('insert-only mode and disabled operations', () => {
  const opts = { ...defaultPolicy, read: 'none' };
  expect(makePolicy(opts).ok).toBe(false);
  const r = makePolicy({ ...opts, update: false });
  expect(r.ok && r.text).toContain('grant insert on table');
  expect(makePolicy({ ...opts, update: false, insert: false }).ok).toBe(false);
});
test('configuration grammar rejects invalid identifiers and extra fields', () => {
  for (const table of ['', 'UPPER', 'one.two', 'two words', 'a'.repeat(49), '@review', '55']) {
    expect(makePolicy({ ...defaultPolicy, table }).ok).toBe(false);
    expect(makePolicy({ ...defaultPolicy, owner: table }).ok).toBe(false);
  }
  expect(makePolicy({ ...defaultPolicy, custom: true }).ok).toBe(false);
  expect(makeHeaders({ ...defaultHeaders, format: 'other' }).ok).toBe(false);
});
test('all supported access choices produce only requested grants', () => {
  for (const read of ['none', 'owner', 'public'])
    for (const insert of [true, false])
      for (const update of [true, false])
        for (const remove of [true, false]) {
          const r = makePolicy({
            ...defaultPolicy,
            read,
            insert,
            update,
            remove,
            publicAcknowledged: true,
          });
          expect(r.ok).toBe(read !== 'none' || (insert && !update && !remove));
          if (r.ok) {
            expect(r.text.includes('for delete to')).toBe(remove);
            expect(r.text.includes('for update to')).toBe(update);
            expect(r.text.includes('for insert to')).toBe(insert);
            expect(r.text.includes('for select to')).toBe(read !== 'none');
            expect(r.text.trim().endsWith('commit;')).toBe(true);
          }
        }
});
test('each header format honors the same choices', () => {
  for (const format of ['netlify', 'plain', 'vercel']) {
    const r = makeHeaders({ ...defaultHeaders, format, forms: false, frames: 'self', images: true });
    if (!r.ok) throw Error();
    expect(r.text).toContain('SAMEORIGIN');
    expect(r.text).toContain("img-src 'self' data:");
    expect(r.text).toContain("form-action 'none'");
    if (format === 'vercel') expect(JSON.parse(r.text).headers[0].headers).toHaveLength(5);
    if (format === 'netlify') expect(r.text.startsWith('/*\n  Content-Security-Policy:')).toBe(true);
  }
});
