import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const [mode] = process.argv.slice(2);
if (!['dev', 'build', 'start'].includes(mode)) throw new Error('Unknown task');
const [major, minor] = process.versions.node.split('.').map(Number);
if (!(major >= 24 || (major === 22 && minor >= 13)))
  throw new Error('Use Node.js 22.13+ in the 22 series or Node.js 24+.');
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
const flags = mode === 'build' ? ['--webpack'] : ['--hostname', '127.0.0.1', '--port', String(port)];
if (mode === 'dev') flags.push('--webpack');
let program;
try {
  program = createRequire(import.meta.url).resolve('next/dist/bin/next');
} catch (error) {
  if (mode === 'build' || error.code !== 'MODULE_NOT_FOUND') throw error;
  console.log('Starting the packaged local build. For live source editing install dependencies first.');
  program = createRequire(import.meta.url).resolve('../runtime/start.cjs');
  flags.length = 0;
}
const child = spawn(
  process.execPath,
  program.endsWith('start.cjs') ? [program] : [program, mode, ...flags],
  {
    stdio: 'inherit',
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
  }
);
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', (code) => {
  process.exitCode = code ?? 0;
});
