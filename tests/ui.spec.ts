import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test('a manual release survives reload, compares answers and downloads a private report', async ({
  page,
}) => {
  const project = 'Sample ' + randomUUID().slice(0, 8);
  await page.goto('/workspace?new=1');
  await page.getByRole('textbox', { name: 'Project name' }).fill(project);
  await page.getByRole('button', { name: 'Create project' }).click();
  const owner = page.getByRole('combobox', { name: 'Assign a release owner' });
  await owner.selectOption('followup');
  await expect(page.getByText('1 of 12 answered · Changes save locally')).toBeVisible();
  await page.reload();
  await expect(owner).toHaveValue('followup');
  await page.getByRole('button', { name: 'Save report' }).click();
  await expect(page.getByText('Incomplete', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Checklist' }).click();
  await owner.selectOption('confirmed');
  await expect(page.getByText('1 of 12 answered · Changes save locally')).toBeVisible();
  await page.getByRole('button', { name: 'Save report' }).click();
  await expect(page.getByText('Follow up to', { exact: false }).last()).toBeVisible();
  await page.getByRole('combobox', { name: 'File format' }).selectOption('json');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download JSON' }).click();
  const result = await downloading;
  const stream = await result.createReadStream();
  let body = '';
  for await (const data of stream) body += data;
  expect(body).not.toContain(project);
  expect(JSON.parse(body).counts.pending).toEqual(11);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test('drafts stay in the browser and public read needs acknowledgement', async ({ page }) => {
  await page.goto('/tools');
  const requests: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' || new URL(r.url()).origin !== new URL(page.url()).origin)
      requests.push(r.method());
  });
  await page.getByLabel('Table name').fill('local_tasks');
  await expect(page.getByRole('heading', { name: 'local_tasks-policy.sql' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Who can read rows?' }).selectOption('public');
  await expect(page.getByRole('button', { name: 'Download' })).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'I intend to make every row and column public.' }).check();
  await expect(page.getByRole('button', { name: 'Download' })).toBeVisible();
  await page.getByRole('link', { name: 'Security headers' }).click();
  await page.getByRole('combobox', { name: 'Export format' }).selectOption('vercel');
  await expect(page.getByRole('heading', { name: 'vercel.json' })).toBeVisible();
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('import only decisions, show AI setup and generate a per-report MCP configuration', async ({
  page,
}) => {
  const invalid = { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') };
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('/workspace?new=1');
  await page.getByText('Import an earlier JSON report').click();
  await page.getByLabel('Import JSON').setInputFiles(invalid);
  await expect(page.getByRole('main').getByRole('alert')).toContainText('12 unique');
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
  const data = {
    source: 'Manual review',
    version: 1,
    project: 'PrivateAlias',
    items: ids.map((id, i) => ({
      id,
      title: 'PrivateTitle',
      state: i === 0 ? 'followup' : 'confirmed',
    })),
  };
  await page
    .getByLabel('Import JSON')
    .setInputFiles({
      name: 'old.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    });
  const alias = 'Local ' + randomUUID().slice(0, 7);
  await page.getByRole('textbox', { name: 'Project name' }).fill(alias);
  await page.getByRole('button', { name: 'Import decisions' }).click();
  await expect(page.getByText('12 of 12 answered · Changes save locally')).toBeVisible();
  await page.getByRole('button', { name: 'Save report' }).click();
  await page.getByRole('button', { name: 'Local AI' }).click();
  await expect(page.locator('.decisionFacts')).toContainText(
    '11 confirmed · 1 follow up · 0 pending · 0 not applicable'
  );
  await expect(page.locator('.decisionFacts li').first()).toContainText('Assign a release owner');
  await page.getByText('Editor prompt · works without Ollama').click();
  await expect(page.locator('.helper pre')).toContainText('Assign a release owner');
  await expect(page.locator('.helper pre')).not.toContainText('PrivateTitle');
  await page.route('**/api/assistant', async (route) => {
    const cmd = route.request().postDataJSON();
    if (cmd.kind === 'config') return route.continue();
    if (cmd.kind === 'check') return route.fulfill({ json: { installed: true, model: 'qwen2.5:1.5b' } });
    expect(cmd).toEqual({ kind: 'explain', focus: 'summary', code: 'FCCCCCCCCCCC' });
    await route.fulfill({
      json: {
        model: 'qwen2.5:1.5b',
        text: '<script>Untrusted</script> Review your decisions.',
        truncated: false,
      },
    });
  });
  await page.getByRole('button', { name: 'Check model' }).click();
  await expect(page.getByText('Model ready on this computer.')).toBeVisible();
  await page.getByRole('button', { name: 'Ask Ollama' }).click();
  await expect(page.locator('.aiResult p')).toContainText('<script>Untrusted</script>');
  await expect(page.locator('.aiResult script')).toHaveCount(0);
  await page.getByRole('button', { name: 'MCP setup' }).click();
  await page.getByRole('button', { name: 'Show local configuration' }).click();
  const config = page.getByLabel('MCP configuration');
  await expect(config).toContainText('VC1-FCCCCCCCCCCC');
  await expect(config).not.toContainText(alias);
  await page.getByLabel('Configuration format').selectOption('vscode');
  await expect(config).toContainText('"servers"');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete saved report' }).click();
  await expect(page.getByText('No reports saved yet')).toBeVisible();
  expect(errors).toEqual([]);
});

test('environment templates contain empty values and download without user data', async ({ page }) => {
  await page.goto('/tools?view=environment');
  await expect(page.getByLabel('Environment draft')).toContainText('!.env.example');
  await page.getByRole('combobox', { name: 'Template' }).selectOption('1');
  const file = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).click();
  const download = await file;
  const stream = await download.createReadStream();
  let text = '';
  for await (const v of stream) text += v;
  expect(text).toContain('SESSION_SECRET=');
  expect(
    text
      .split('\n')
      .filter((s) => s.includes('='))
      .every((s) => s.endsWith('='))
  ).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
