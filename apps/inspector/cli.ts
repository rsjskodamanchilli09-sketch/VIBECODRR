// Standalone, read-only inspection. Does not load the inspected project's config or dependencies.
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { lstat, readdir, readFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { inspect } from '../../packages/inspector/engine';
import { ignoredDir, intake } from '../../packages/inspector/input';
import { exportText, findings, position } from '../../packages/inspector/report';
import type { Input } from '../../packages/inspector/model';

const help =
  'VIBECODRR by JAS Studios\nnode runtime/inspect.cjs <project folder or ZIP> [--json | --markdown]\nExit codes  0 no errors · 1 findings with errors · 2 could not finish';
async function analyze(inputPath: string, format: string) {
  const full = resolve(inputPath),
    root = basename(full),
    stat = await lstat(full);
  let choice: Input;
  let ignored = 0;
  if (stat.isDirectory()) {
    const files: Extract<Input, { mode: 'Folder' }>['files'] = [];
    async function walk(dir: string, names: string[]) {
      if (names.length > 100) throw Error('Too many levels');
      for (const e of await readdir(dir, { withFileTypes: true })) {
        const abs = join(dir, e.name);
        if (e.isSymbolicLink() || (e.isDirectory() && ignoredDir.test(e.name))) {
          ignored++;
          continue;
        }
        if (e.isDirectory()) {
          await walk(abs, [...names, e.name]);
          continue;
        }
        if (!e.isFile()) continue;
        if (files.length >= 20000) throw Error('Too many files');
        const metadata = await lstat(abs);
        if (!metadata.isFile()) continue;
        files.push({
          path: [...names, e.name].join('/'),
          file: {
            size: metadata.size,
            arrayBuffer: async () => {
              const now = await lstat(abs);
              if (!now.isFile() || now.size !== metadata.size || now.ino !== metadata.ino)
                throw Error('File changed while reading');
              return Uint8Array.from(await readFile(abs)).buffer;
            },
          },
        });
      }
    }
    await walk(full, [root]);
    choice = { mode: 'Folder', files };
  } else if (stat.isFile() && /\.zip$/i.test(full) && stat.size <= 104857600) {
    choice = { mode: 'ZIP', file: new File([Uint8Array.from(await readFile(full))], root) };
  } else throw Error('Invalid input');
  const data = await intake(choice, () => {});
  data.skipped += ignored;
  const r = inspect(data, choice.mode);
  const items = findings(r, r.kind),
    errors = items.filter((i) => i.level === 'Error').length;
  // Remove control characters from terminal output, including untrusted file and reference names.
  const text = format
    ? exportText(r, r.kind, format === '--json' ? 'json' : 'md')
    : [
        'VIBECODRR by JAS Studios · ' + r.kind,
        r.checked +
          ' reviewed · ' +
          r.skipped +
          ' excluded entries · ' +
          errors +
          ' errors · ' +
          items.length +
          ' total findings',
        ...items.map(
          (i) =>
            '[' +
            i.level +
            '] ' +
            [position(i), i.title, i.target].filter(Boolean).join(' • ') +
            '\n  ' +
            i.fix
        ),
        ...r.notes,
        'Static quality checks only. Verify findings in your app.',
      ].join('\n');
  return {
    text: text.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, ' '),
    status: errors ? 1 : 0,
  };
}
if (isMainThread) {
  const [input, format = '', ...extra] = process.argv.slice(2);
  if (!input || input === '--help' || !['', '--json', '--markdown'].includes(format) || extra.length) {
    console.log(help);
    process.exitCode = input === '--help' ? 0 : 2;
  } else {
    const worker = new Worker(__filename, { workerData: { input, format } });
    const timer = setTimeout(() => {
      void worker.terminate();
    }, 60000);
    let answered = false;
    worker.once('message', ({ text, status }) => {
      answered = true;
      console.log(text);
      process.exitCode = status;
    });
    worker.once('error', () => {
      process.exitCode = 2;
    });
    worker.once('exit', () => {
      clearTimeout(timer);
      if (!answered) {
        console.error(
          'VIBECODRR could not inspect this input. Check the path, file permissions and size limits.'
        );
        process.exitCode = 2;
      }
    });
  }
} else {
  analyze(workerData.input, workerData.format)
    .then((r) => parentPort!.postMessage(r))
    .catch(() => {
      process.exitCode = 2;
    });
}
