import { inspect } from '../../packages/inspector/engine';
import { intake } from '../../packages/inspector/input';
import type { Input, Out } from '../../packages/inspector/model';
function send(message: Out) {
  self.postMessage(message);
}
self.onmessage = async (e: MessageEvent<Input | { mode: 'Live page'; name: string; text: string }>) => {
  const input = e.data;
  const progress = (step: string) => send({ step });
  try {
    progress('Indexing project files');
    const project =
      input.mode === 'Live page'
        ? { files: [{ path: 'page.html', text: input.text }], name: input.name, skipped: 0 }
        : await intake(input, progress);
    send({ report: inspect(project, input.mode, progress) });
  } catch (e) {
    send({
      error:
        e instanceof Error &&
        e.constructor === Error &&
        /^(?:Invalid path|This HTML|Select a web|ZIP |Could not read|Cannot read this|Duplicate file|Choose a smaller|No readable)/.test(
          e.message
        )
          ? e.message
          : 'Could not process this project. Try a smaller folder or a fresh, standard ZIP.',
    });
  }
};
