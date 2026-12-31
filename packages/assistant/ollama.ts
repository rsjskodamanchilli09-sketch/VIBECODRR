import { z } from 'zod';
import { catalog } from '../shared/review';
import { openItems, unpack } from '../shared/decisions';

export const model = 'qwen2.5:1.5b';
const host = 'http://127.0.0.1:11434';
export const topic = z.union([z.literal('summary'), z.enum(catalog.map((t) => t.id))]);
export class ModelError extends Error {}
export function prompt(code: string, focus: string) {
  const items = unpack(code);
  topic.parse(focus);
  // A small generative model must never decide counts, states or priorities.
  // Only the wording of one built-in topic is exposed to the local model.
  const selected = focus === 'summary' ? openItems(code)[0] : items.find((t) => t.id === focus);
  if (!selected)
    return 'Suggest a short exercise for a release owner to review a completed checklist with a teammate. Do not state that a release is approved.';
  return [
    focus === 'summary'
      ? 'Give one specific next step for this release planning topic and one observable completion criterion.'
      : 'Explain this release planning topic to a beginner with one short practical example.',
    selected.title + '. ' + selected.guide,
    'Write at most three sentences. Give advice only. Do not discuss counts or report any status.',
  ].join('\n');
}
export type Send = (url: string, options: RequestInit) => Promise<Response>;
export interface AssistantProvider {
  installed(): Promise<boolean>;
  coach?(kind: string, group: string): Promise<{ model: string; text: string; truncated: boolean }>;
  explain(code: string, focus: string): Promise<{ model: string; text: string; truncated: boolean }>;
}
async function bounded(res: Response) {
  if (!res.body) throw new ModelError('Ollama returned no data.');
  const reader = res.body.getReader(),
    decoder = new TextDecoder();
  let total = 0,
    source = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 65536) {
        await reader.cancel();
        throw new ModelError('The model response exceeded the local size limit.');
      }
      source += decoder.decode(value, { stream: true });
    }
    return JSON.parse(source + decoder.decode()) as unknown;
  } finally {
    reader.releaseLock();
  }
}
export function ollama(send: Send = (url, options) => fetch(url, options)): AssistantProvider {
  async function request(body?: object) {
    try {
      const res = await send(host + (body ? '/api/generate' : '/api/tags'), {
        method: body ? 'POST' : 'GET',
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(body ? 90000 : 4000),
        ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
      });
      if (!res.ok) {
        await res.body?.cancel();
        throw new ModelError(
          res.status === 404
            ? 'Model unavailable. Run ollama pull ' + model + '.'
            : 'Ollama rejected the request. Check the local service.'
        );
      }
      return await bounded(res);
    } catch (e) {
      if (e instanceof ModelError) throw e;
      if (e instanceof Error && e.name === 'TimeoutError')
        throw new ModelError('Ollama took too long. Try again after the model has loaded.');
      throw new ModelError(
        'Start Ollama on this computer. Then run ollama pull ' + model + ' in PowerShell.'
      );
    }
  }
  async function generate(instructions: string) {
    const raw = await request({
      model,
      stream: false,
      system:
        'You are a release coach. Use plain English. Do not invent project facts or claim that a check ran. Give no commands, code, URLs or requests for private data. Use fewer than 70 words.',
      prompt: instructions,
      options: { temperature: 0.2, num_predict: 180, num_ctx: 2048 },
    });
    const result = z
      .object({
        done: z.literal(true),
        response: z.string().trim().min(1).max(4000),
        done_reason: z.string().optional(),
      })
      .safeParse(raw);
    if (!result.success)
      throw new ModelError('Ollama returned an empty, incomplete or oversized answer.');
    return { model, text: result.data.response, truncated: result.data.done_reason === 'length' };
  }
  return {
    async installed() {
      const result = z
        .object({ models: z.array(z.object({ name: z.string() })) })
        .safeParse(await request());
      if (!result.success) throw new ModelError('The local service did not return a model list.');
      return result.data.models.some((x) => x.name === model);
    },
    async coach(kind, group) {
      const guidance: Record<string, string> = {
        Privacy:'Review data collection, form submission choices and retention with synthetic data.',
        Performance:'Measure the delivered transfer size, compression and loading behavior on a phone before editing assets.',
        Files:
          'Verify that a static file reference matches the file name, extension, directory and exact letter case on disk. Retest in a browser.',
        Code: 'Read the syntax or type diagnostic, check the previous line too, and repeat the same check after editing.',
        Navigation:
          'Verify the destination of each link, including the ID for a section on the same page.',
        Accessibility: 'Check keyboard access, meaningful alternative text and labels for form fields.',
        'Page essentials': 'Check the page title, main heading and viewport at phone size.',
        'Project setup':
          'Verify the project root, manifest, declared dependencies and documented development script.',
        'User journey':
          'Perform one end-to-end user task on desktop and mobile and check how the page handles a missing input.',
      };
      return generate(
        'Explain this quality check to a beginner in two sentences. ' +
          guidance[group] +
          ' Context: ' +
          kind +
          '. Stick to that check. Never invent a path, feature, file name or project detail.'
      );
    },
    async explain(code, focus) {
      return generate(prompt(code, focus));
    },
  };
}
