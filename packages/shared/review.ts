import { z } from 'zod';

export const catalog = [
  {
    id: 'owner',
    group: 'Access',
    title: 'Assign a release owner',
    guide: 'Agree who can approve this version and who will cover for them.',
  },
  {
    id: 'scope',
    group: 'Access',
    title: 'Agree on the roles',
    guide: 'Document what a guest, a member and an administrator should each be able to do.',
  },
  {
    id: 'data',
    group: 'Access',
    title: 'Decide who owns each record',
    guide: 'Choose which records are private, shared with a team or intended to be public.',
  },
  {
    id: 'accounts',
    group: 'Access',
    title: 'Plan account recovery',
    guide: 'Agree how a user can regain access and how a former teammate loses it.',
  },
  {
    id: 'minimum',
    group: 'Privacy',
    title: 'Limit the data you collect',
    guide: 'Give every personal data field a reason to exist. Leave out fields you do not need.',
  },
  {
    id: 'retention',
    group: 'Privacy',
    title: 'Set a deletion schedule',
    guide: 'Record how long the team keeps personal data, logs, exports and backups.',
  },
  {
    id: 'logs',
    group: 'Privacy',
    title: 'Choose safe log fields',
    guide: 'Log event names and internal request IDs. Keep user content and credentials out of logs.',
  },
  {
    id: 'notice',
    group: 'Privacy',
    title: 'Explain your data choices',
    guide: 'Tell people what is stored, where it goes and how they can request deletion.',
  },
  {
    id: 'changes',
    group: 'Delivery',
    title: 'Review the release changes',
    guide: 'Have a teammate or maintainer sign off on the changes, including AI-generated edits.',
  },
  {
    id: 'settings',
    group: 'Delivery',
    title: 'Prepare release settings',
    guide: 'Keep private values in server-side settings. Use a separate configuration for development.',
  },
  {
    id: 'rollback',
    group: 'Recovery',
    title: 'Prepare a rollback',
    guide: 'Record the last known working version and who can restore it if the release fails.',
  },
  {
    id: 'contact',
    group: 'Recovery',
    title: 'Choose a private contact',
    guide: 'Give users a private way to report concerns and assign someone to reply.',
  },
] as const;
export const states = ['pending', 'confirmed', 'followup', 'skipped'] as const;
export const caption = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  followup: 'Follow up',
  skipped: 'Not applicable',
};
export type State = (typeof states)[number];
export type Item = { id: string; group: string; title: string; guide: string; state: State };
export type Snapshot = {
  id: string;
  projectId: string;
  name: string;
  release: string;
  saved: string;
  items: Item[];
};
export type Project = {
  id: string;
  name: string;
  release: string;
  revision: number;
  updated: string;
  items: Item[];
  history: Snapshot[];
};
export const blankItems = (): Item[] => catalog.map((item) => ({ ...item, state: 'pending' }));
const label = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[A-Za-z0-9][A-Za-z0-9 ._-]*$/);
const identity = { id: z.uuid(), revision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER) };
const names = { name: label(44), release: label(28) };
const itemIds = catalog.map((item) => item.id);
export const decisionCode = z
  .string()
  .length(catalog.length)
  .regex(/^[PCFS]+$/);
export const command = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('create'), ...names }),
  z.strictObject({ kind: z.literal('import'), ...names, decisions: decisionCode }),
  z.strictObject({ kind: z.literal('removeSnapshot'), ...identity, snapshot: z.uuid() }),
  z.strictObject({ kind: z.literal('rename'), ...identity, ...names }),
  z.strictObject({
    kind: z.literal('decide'),
    ...identity,
    item: z.enum(itemIds),
    state: z.enum(states),
  }),
  z.strictObject({ kind: z.literal('snapshot'), ...identity }),
  z.strictObject({ kind: z.literal('restart'), ...identity, release: names.release }),
  z.strictObject({ kind: z.literal('delete'), ...identity }),
]);
export type Command = z.infer<typeof command>;

export function summary(items: Item[]) {
  const counts = { pending: 0, confirmed: 0, followup: 0, skipped: 0 };
  for (const i of items) counts[i.state]++;
  const total = items.length,
    answered = total - counts.pending;
  return { ...counts, total, answered, percent: total ? Math.round((answered * 100) / total) : 0 };
}

export function compare(current: Snapshot, prior: Snapshot) {
  if (current.projectId !== prior.projectId) throw Error('Select two reports from one project.');
  const before = new Map(prior.items.map((i) => [i.id, i]));
  const after = new Map(current.items.map((i) => [i.id, i]));
  return [...new Set([...before.keys(), ...after.keys()])].flatMap((key) => {
    const a = before.get(key),
      b = after.get(key);
    return a?.state === b?.state
      ? []
      : [{ id: key, title: (b ?? a)!.title, from: a?.state, to: b?.state }];
  });
}
export const disclosure =
  'Manual release review. No automated tests or scans were performed by this report. Decisions reflect the reviewer’s answers.';
