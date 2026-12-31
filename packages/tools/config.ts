import { z } from 'zod';

const identifier = z
  .string()
  .min(1)
  .max(48)
  .regex(/^[a-z][a-z0-9_]*$/);
export const policySchema = z.strictObject({
  table: identifier,
  owner: identifier,
  read: z.enum(['owner', 'public', 'none']),
  insert: z.boolean(),
  update: z.boolean(),
  remove: z.boolean(),
  publicAcknowledged: z.boolean(),
});
export type Policy = z.infer<typeof policySchema>;
export const defaultPolicy: Policy = {
  table: 'notes',
  owner: 'user_id',
  read: 'owner',
  insert: true,
  update: true,
  remove: false,
  publicAcknowledged: false,
};
export type Draft = { ok: true; text: string; filename: string } | { ok: false; error: string };

// Drafts are deliberately for a new, unconfigured table. Existing policies
// can interact with new policies, so no merge or execution is attempted.
export function makePolicy(input: unknown): Draft {
  const parsed = policySchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      error: 'Use 1–48 lowercase letters, digits or underscores. Start with a letter.',
    };
  const { table, owner, read, insert, update, remove, publicAcknowledged } = parsed.data;
  if (read === 'public' && !publicAcknowledged)
    return { ok: false, error: 'Acknowledge public visibility to generate this draft.' };
  if (read === 'none' && (update || remove))
    return { ok: false, error: 'Enable reads for updates and deletes, or turn those operations off.' };
  if (read === 'none' && !insert)
    return { ok: false, error: 'Choose at least one permission for this draft.' };
  const resource = `public."${table}"`;
  const owned = `(select auth.uid()) = "${owner}"`;
  const permissions = [
    read !== 'none' && 'select',
    insert && 'insert',
    update && 'update',
    remove && 'delete',
  ].filter(Boolean);
  const sql = [
    '-- VIBECODRR by JAS Studios',
    '-- Review only. For a NEW table with no existing policies, grants to other roles or column grants.',
    `-- "${owner}" must be a non-null UUID tied to the signed-in user.`,
    '-- Applies to ordinary API roles. Review privileged roles separately.',
    ...(read === 'public' ? ['-- PUBLIC READ: every row and column will be visible to visitors.'] : []),
    ...(read === 'none' ? ['-- Insert only. Do not request returned rows.'] : []),
    'begin;',
    `alter table ${resource} enable row level security;`,
    `revoke all privileges on table ${resource} from public, anon, authenticated;`,
    `grant ${permissions.join(', ')} on table ${resource} to authenticated;`,
  ];
  if (read === 'public') sql.push(`grant select on table ${resource} to anon;`);
  const rule = (name: string, verb: string, roles: string, clause: string) => {
    sql.push(
      '',
      `create policy "jas_${name}" on ${resource}`,
      `  for ${verb} to ${roles}`,
      `  ${clause};`
    );
  };
  if (read === 'public') rule('public_read', 'select', 'anon, authenticated', 'using (true)');
  if (read === 'owner') rule('owner_read', 'select', 'authenticated', `using (${owned})`);
  if (insert) rule('owner_insert', 'insert', 'authenticated', `with check (${owned})`);
  if (update)
    rule('owner_update', 'update', 'authenticated', `using (${owned})\n  with check (${owned})`);
  if (remove) rule('owner_delete', 'delete', 'authenticated', `using (${owned})`);
  sql.push('', 'commit;', '');
  return { ok: true, text: sql.join('\n'), filename: table + '-policy.sql' };
}

const headerSchema = z.strictObject({
  format: z.enum(['netlify', 'vercel', 'plain']),
  frames: z.enum(['none', 'self']),
  images: z.boolean(),
  forms: z.boolean(),
});
export type HeadersConfig = z.infer<typeof headerSchema>;
export const defaultHeaders: HeadersConfig = {
  format: 'netlify',
  frames: 'none',
  images: false,
  forms: true,
};
export function makeHeaders(input: unknown): Draft {
  const settings = headerSchema.safeParse(input);
  if (!settings.success) return { ok: false, error: 'Select a supported format and framing setting.' };
  const { format, frames, images, forms } = settings.data;
  const policy = [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    `frame-ancestors '${frames}'`,
    `form-action '${forms ? 'self' : 'none'}'`,
    `img-src 'self'${images ? ' data:' : ''}`,
  ].join('; ');
  const values = [
    ['Content-Security-Policy', policy],
    ['X-Frame-Options', frames === 'none' ? 'DENY' : 'SAMEORIGIN'],
    ['X-Content-Type-Options', 'nosniff'],
    ['Referrer-Policy', 'no-referrer'],
    ['Permissions-Policy', 'camera=(), microphone=(), geolocation=()'],
  ];
  if (format === 'vercel')
    return {
      ok: true,
      filename: 'vercel.json',
      text:
        JSON.stringify(
          { headers: [{ source: '/(.*)', headers: values.map(([key, value]) => ({ key, value })) }] },
          null,
          2
        ) + '\n',
    };
  const indent = format === 'netlify' ? '  ' : '';
  return {
    ok: true,
    filename: indent ? '_headers' : 'headers.txt',
    text: (indent ? '/*\n' : '') + values.map(([k, v]) => indent + k + ': ' + v).join('\n') + '\n',
  };
}
