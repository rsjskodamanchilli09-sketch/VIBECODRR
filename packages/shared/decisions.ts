import { z } from 'zod';
import {
  catalog,
  states,
  decisionCode,
  caption,
  summary,
  disclosure,
  type Item,
  type State,
} from './review';

// Version 1 uses fixed positions. A new order requires a new version and migration.
const ids = [
  'owner',
  'scope',
  'data',
  'accounts',
  'minimum',
  'retention',
  'logs',
  'notice',
  'changes',
  'settings',
  'rollback',
  'contact',
];
const symbols: Record<State, string> = { pending: 'P', confirmed: 'C', followup: 'F', skipped: 'S' };
const choices = z
  .array(z.object({ id: z.enum(catalog.map((t) => t.id)), state: z.enum(states) }))
  .length(ids.length);
export function pack(items: unknown): string {
  const entries = new Map(
    choices.parse(items).map(({ id, state }) => [String(id), symbols[state]] as const)
  );
  return decisionCode.parse(ids.map((id) => entries.get(id)).join(''));
}
export function unpack(code: string): Item[] {
  decisionCode.parse(code);
  return catalog.map((task) => {
    const state = states.find((s) => symbols[s] === code[ids.indexOf(task.id)]);
    if (!state) throw Error('Unsupported review version.');
    return { ...task, state };
  });
}
export function importReport(value: unknown) {
  const data = z
    .object({ source: z.literal('Manual review'), version: z.literal(1), items: choices })
    .parse(value);
  return pack(data.items);
}
export function openItems(code: string) {
  const items = unpack(code);
  return ['followup', 'pending'].flatMap((s) => items.filter((t) => t.state === s));
}
export function handoffPrompt(code: string) {
  const open = openItems(code),
    c = summary(unpack(code));
  return [
    disclosure,
    'Help me plan this release. Give a short, practical next step for each open decision. Ask before making changes. Do not request private information.',
    ...open.map((t) => `- ${caption[t.state]} | ${t.title}. ${t.guide}`),
    ...(!open.length
      ? ['No pending or follow-up items. Confirm the recorded choices with the release owner.']
      : []),
    `Not applicable: ${c.skipped}.`,
  ].join('\n');
}
