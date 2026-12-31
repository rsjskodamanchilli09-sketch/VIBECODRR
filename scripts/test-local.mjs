import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
const result = spawnSync(process.execPath, [cli, 'test', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, VC_PORTABLE: '1' },
});
process.exitCode = result.status ?? 1;
