import { test, expect, type Page } from '@playwright/test';
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { archive, cleanHTML } from './zip';
const fits = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
const results = async (page: Page) =>
  expect(page.locator('.vc-summary')).toBeVisible({ timeout: 10000 });
const storeZIP = () => ({
  name: 'Store.zip',
  mimeType: 'application/zip',
  buffer: archive([
    [
      'index.html',
      cleanHTML.replace(
        '<h1>Welcome</h1>',
        '<h1>Streetwear clothing store</h1><img alt="Tee" src="images/tee.webp"><button>Add to cart</button>'
      ),
    ],
    ['shop.js', "import './prices.js'"],
  ]),
});
test('project type override, filtering, download and session history', async ({ page }) => {
  const posts: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().includes('/api/')) posts.push(r.url());
  });
  await page.goto('/');
  await fits(page);
  await expect(page.locator('.studio')).toContainText('JAS STUDIOS');
  await page.getByLabel('Project ZIP').setInputFiles(storeZIP());
  await results(page);
  await expect(page.getByLabel('Project type')).toHaveValue('Clothing store');
  await expect(page.locator('.vc-list')).toContainText('images/tee.webp');
  await fits(page);
  await page.getByLabel('Search findings').fill('prices');
  await expect(page.locator('.vc-issue')).toHaveCount(1);
  await page.getByLabel('Search findings').fill('');
  await page.getByRole('button', { name: 'Errors 2' }).click();
  await expect(page.locator('.vc-issue')).toHaveCount(2);
  await page.getByLabel('Project type').selectOption('Browser game');
  await expect(page.locator('.vc-list')).toContainText('restart a round');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON', exact: true }).click();
  const file = await downloading,
    stream = await file.createReadStream();
  let contents = '';
  for await (const part of stream) contents += part;
  const data = JSON.parse(contents);
  expect(data.selectedType).toBe('Browser game');
  expect(data.publisher).toBe('JAS Studios');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.vc-print')).toBeVisible();
  await expect(page.locator('.vc-print')).toContainText('JAS Studios');
  await page.emulateMedia({ media: 'screen' });
  await page.locator('.vc-back button').click();
  await page.getByRole('button', { name: /Recent scans/ }).click();
  await page.locator('.history-line').click();
  await results(page);
  await expect(page.getByLabel('Project type')).toHaveValue('Clothing store');
  await page.locator('.vc-back button').click();
  await page.getByRole('button', { name: /Recent scans/ }).click();
  await page.getByRole('button', { name: 'Clear history' }).click();
  await expect(page.getByRole('button', { name: /Recent scans/ })).toHaveCount(0);
  expect(posts).toEqual([]);
});
test('real folder, excluded files, repeat check and fixed project', async ({ page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'A design project '));
  try {
    mkdirSync(join(dir, 'src'));
    writeFileSync(join(dir, 'index.html'), cleanHTML);
    writeFileSync(
      join(dir, 'src', 'app.js'),
      "import './lost.js';\nthrow Error('SHOULD_NEVER_EXECUTE');"
    );
    writeFileSync(join(dir, '.env.local'), 'IGNORED_VALUE');
    writeFileSync(join(dir, 'credentials.json'), 'invalid');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    const pick = () => page.locator('input[webkitdirectory]').setInputFiles(dir);
    await pick();
    await results(page);
    await expect(page.locator('.vc-list')).toContainText('src/lost.js');
    await expect(page.locator('.vc-list')).not.toContainText('credentials');
    await page.locator('.vc-back button').click();
    writeFileSync(join(dir, 'src', 'lost.js'), 'export {}');
    await pick();
    await results(page);
    await expect(page.locator('.vc-empty')).toContainText('No issues found');
    await expect(page.locator('.vc-diff')).toContainText('1 no longer listed');
    expect(errors).toEqual([]);
    await fits(page);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test('compressed ZIP, bad ZIP recovery, copy, category-only optional coaching', async ({ page }) => {
  await page.goto('/');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const load = (buffer: Buffer) =>
    page
      .getByLabel('Project ZIP')
      .setInputFiles({ buffer, mimeType: 'application/zip', name: 'Demo.zip' });
  await load(Buffer.from('bad'));
  await expect(page.getByRole('main').getByRole('alert')).toContainText('ZIP');
  await load(
    archive([
      ['site/index.html', cleanHTML],
      ['site/app.ts', 'const broken: number = "DO_NOT_SEND"'],
    ])
  );
  await results(page);
  await expect(page.locator('.vc-list')).toContainText('2322');
  await page.locator('.vc-handoff button').first().click();
  await expect(page.locator('.vc-toast')).toBeVisible();
  const content = await page.evaluate(() => navigator.clipboard.readText());
  expect(content).toContain('2322');
  expect(content).not.toContain('DO_NOT_SEND');
  await page.route('**/api/assistant', async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      kind: 'coach',
      category: 'Web project',
      group: 'Code',
    });
    await route.fulfill({ json: { text: 'One way to check.' } });
  });
  await page.locator('.local-coach summary').click();
  await page.getByRole('button', { name: 'Ask local AI' }).click();
  await expect(page.locator('.vc-handoff')).toContainText('One way to check.');
  await fits(page);
});
test('page consent and restricted local URLs, inert HTML fixture, no asset visits', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Website URL' }).click();
  const start = page.getByRole('button', { name: 'Check page' });
  await page.getByLabel('Public HTTPS URL').fill('https://localhost');
  await expect(start).toBeDisabled();
  await page.getByRole('checkbox').check();
  await start.click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('HTTPS');
  await fits(page);
  const external: string[] = [];
  page.on('request', (r) => {
    if (r.url().startsWith('https:')) external.push(r.url());
  });
  await page.route('**/api/page', async (route) => {
    expect(route.request().postDataJSON()).toEqual({ url: 'https://example.com', authorized: true });
    await route.fulfill({
      json: {
        name: 'example.com',
        text: '<h1>Streetwear</h1><button>Add to cart</button><img src="https://example.com/image.png"><script>document.title="should not run"</script>',
      },
    });
  });
  await page.getByLabel('Public HTTPS URL').fill('https://example.com');
  await start.click();
  await results(page);
  await expect(page.getByLabel('Project type')).toHaveValue('Clothing store');
  await expect(page.locator('.vc-list')).toContainText('alt attribute');
  await expect(page.locator('.vc-list')).not.toContainText('Referenced file not found');
  await expect(page).not.toHaveTitle('should not run');
  expect(external).toEqual([]);
  await fits(page);
});

test('drag a ZIP onto the inspector and read a clean report with zero posts', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Select ZIP' })).toBeEnabled();
  const posts: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().includes('/api/')) posts.push(r.url());
  });
  const dataTransfer = await page.evaluateHandle(
    (array) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(array)], 'Office.zip', { type: 'application/zip' }));
      return transfer;
    },
    Array.from(archive([['index.html', cleanHTML]]))
  );
  await page.locator('.vc-upload').dispatchEvent('drop', { dataTransfer });
  await dataTransfer.dispose();
  await results(page);
  await expect(page.locator('.vc-summary')).toContainText('Office');
  await expect(page.locator('.vc-empty')).toContainText('No issues found');
  expect(posts).toEqual([]);
});

test('appearance persists, the cursor background can be paused and motion preferences take priority', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  await expect(page.locator('canvas.aurora')).toBeVisible();
  await expect(page.getByRole('link', { name: 'VIBECODRR home' })).toBeVisible();
  await page.getByLabel('Switch to light mode').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByLabel('Pause background animation').click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
  await page.getByLabel('Switch to dark mode').click();
  await page.getByLabel('Play background animation').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  if (isMobile) {
    await page.getByLabel('Open menu').click();
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await page.getByLabel('Close menu').click();
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.getByLabel('Reduced motion is on in your system')).toBeDisabled();
  await expect(page.locator('.jas-intro')).not.toBeVisible();
  await fits(page);
});
test('each finding, filters, selection across filters and prompt edits use the clipboard', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.getByLabel('Project ZIP').setInputFiles(storeZIP());
  await results(page);
  const read = () => page.evaluate(() => navigator.clipboard.readText());
  const shirt = page.locator('.vc-issue').filter({ hasText: 'tee.webp' });
  await shirt.locator('.issue-copy').click();
  await expect.poll(read).toContain('images/tee.webp');
  expect(await read()).toContain('index.html:1');
  expect(await read()).not.toContain('prices.js');
  const all = page.locator('.ai-buttons button').first();
  await all.click();
  await expect.poll(read).toContain('prices.js');
  expect(await read()).toContain('images/tee.webp');
  await shirt.getByRole('checkbox').check();
  await page.getByLabel('Search findings').fill('prices');
  await page.getByRole('button', { name: 'Preview & edit' }).click();
  const editor = page.getByLabel('Editor prompt');
  await expect(editor).toHaveValue(/images\/tee.webp/);
  expect(await editor.inputValue()).not.toContain('prices.js');
  await editor.fill('Please check my image path.');
  await page.getByRole('button', { name: 'Copy prompt', exact: true }).click();
  await expect.poll(read).toBe('Please check my image path.');
  await page.getByRole('button', { name: 'Clear selection' }).click();
  await all.click();
  await expect.poll(read).toContain('prices.js');
  expect(await read()).not.toContain('images/tee.webp');
  await fits(page);
});
test('blocked clipboard selects an editable prompt with the warning and location', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
  );
  await page.goto('/');
  await page.getByLabel('Project ZIP').setInputFiles({
    name: 'Review.zip',
    mimeType: 'application/zip',
    buffer: archive([['index.html', cleanHTML.replace('</body>', '<img src="photo.svg"></body>')]]),
  });
  await results(page);
  await page.locator('.vc-Warning .issue-copy').first().click({ timeout: 4000 });
  const editor = page.getByLabel('Editor prompt');
  await expect(editor).toHaveValue(/\[Warning\]/);
  await expect(editor).toHaveValue(/index.html:1/);
  await expect(editor).toHaveValue(/alt attribute/);
  await expect(page.locator('.manual-copy')).toBeVisible();
  await expect
    .poll(() => editor.evaluate((t: HTMLTextAreaElement) => t.selectionEnd - t.selectionStart))
    .toBe((await editor.inputValue()).length);
  await fits(page);
  await page.keyboard.press('Escape');
  await expect(editor).not.toBeVisible();
});
test('manual launch review survives a return to history and never changes the automated count', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('footer .version')).toHaveCount(0);
  await page
    .getByLabel('Project ZIP')
    .setInputFiles({
      name: 'Clean.zip',
      mimeType: 'application/zip',
      buffer: archive([['index.html', cleanHTML]]),
    });
  await results(page);
  await page.locator('#manual-review summary').click();
  await page.getByLabel('Admin access').selectOption({ label: 'Needs work' });
  await expect(page.locator('.vc-empty')).toContainText('No issues found');
  await page.getByRole('button', { name: 'Preview test plan prompt' }).click();
  await expect(page.getByLabel('Editor prompt')).toHaveValue(/Admin access \(Needs work\)/);
  await page.getByRole('button', { name: 'Close prompt' }).click();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.vc-print')).toContainText('Admin access — Needs work');
  await page.emulateMedia({ media: 'screen' });
  await page.locator('.vc-back button').click();
  await page.getByRole('button', { name: /Recent scans/ }).click();
  await page.locator('.history-line').click();
  await page.locator('#manual-review summary').click();
  await expect(page.getByLabel('Admin access')).toHaveValue('Needs work');
  await fits(page);
});
test('monitor rechecks just the authorized page and stops on request', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  let requests = 0;
  await page.route('**/api/page', async (r) => {
    requests++;
    expect(r.request().postDataJSON()).toEqual({ authorized: true, url: 'https://app.netlify.app' });
    await r.fulfill({
      json: { name: 'app.netlify.app', text: cleanHTML.replace('Welcome', 'Page ' + requests) },
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Website URL' }).click();
  await page.getByLabel('Public HTTPS URL').fill('https://app.netlify.app');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Check page' }).click();
  await results(page);
  await page.locator('.monitor summary').click();
  expect(requests).toBe(1);
  await page.getByRole('button', { name: 'Start monitoring' }).click();
  await page.clock.fastForward(300500);
  await expect(page.locator('.monitor')).toContainText('HTML changed');
  await page.getByRole('button', { name: 'Stop monitoring' }).click();
  await page.clock.fastForward(600500);
  expect(requests).toBe(2);
  await fits(page);
});
