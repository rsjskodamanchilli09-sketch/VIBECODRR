import { defineConfig, devices } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Launch against a disposable local database, never the developer's workspace.
const portable = process.env.VC_PORTABLE === '1';
const port = portable ? '3242' : '3241';
const baseURL = 'http://127.0.0.1:' + port;
const scratch = process.env.VC_E2E_DIR || mkdtempSync(join(tmpdir(), 'jas-browser-'));
process.env.VC_E2E_DIR = scratch;
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 45000,
  use: {
    baseURL,
    acceptDownloads: true,
    trace: 'off',
    launchOptions: process.env.VC_CHROMIUM ? { executablePath: process.env.VC_CHROMIUM } : {},
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 5'] } },
  ],
  webServer: {
    command: portable ? 'node runtime/start.cjs' : 'npm run start',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 90000,
    env: { PORT: port, VC_DATA_DIR: scratch },
  },
});
