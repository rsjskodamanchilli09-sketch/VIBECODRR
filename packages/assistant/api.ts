import { groups, kinds } from '../inspector/model';
import { z } from 'zod';
import { join } from 'node:path';
import { localApi } from '../storage/api';
import { ReviewError } from '../storage/repository';
import { decisionCode } from '../shared/review';
import { ModelError, model, ollama, topic, type AssistantProvider } from './ollama';

const input = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('coach'), category: z.enum(kinds), group: z.enum(groups) }),
  z.strictObject({ kind: z.literal('check') }),
  z.strictObject({ kind: z.literal('explain'), code: decisionCode, focus: topic }),
  z.strictObject({ kind: z.literal('config'), code: decisionCode }),
]);
function reply(data: object) {
  return Response.json(data, {
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}
export function assistantApi(
  hosts: string[] | null,
  provider: AssistantProvider = ollama(),
  now = Date.now
) {
  let busy = false,
    next = 0;
  return localApi(
    async (action, req) => {
      if (req.method !== 'POST') throw new ReviewError(405, 'Use POST.');
      const body = input.safeParse(action);
      if (!body.success) throw new ReviewError(400, 'Select a valid saved review and topic.');
      const a = body.data;
      if (a.kind === 'config') {
        const entry = join(process.cwd(), 'runtime', 'mcp.cjs');
        return reply({
          mcpServers: { vibecodrr: { command: process.execPath, args: [entry, 'VC1-' + a.code] } },
        });
      }
      if (busy || (a.kind !== 'check' && now() < next))
        throw new ReviewError(429, 'Please wait a moment for the previous local AI request.');
      busy = true;
      try {
        if (a.kind === 'check') return reply({ model, installed: await provider.installed() });
        next = now() + 2000;
        if (a.kind === 'coach') {
          if (!provider.coach) throw new ModelError('This provider lacks the local coaching feature.');
          return reply(await provider.coach(a.category, a.group));
        }
        return reply(await provider.explain(a.code, a.focus));
      } catch (err) {
        throw new ReviewError(
          503,
          err instanceof ModelError
            ? err.message
            : 'Local AI is unavailable. Check your Ollama installation.'
        );
      } finally {
        busy = false;
      }
    },
    hosts,
    now
  );
}
