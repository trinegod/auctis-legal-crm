import { chromium, expect } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const directory = join(root, 'handoff/desktop/AUCTIS-Desktop');
const manifest = JSON.parse(await readFile(join(directory, 'package-manifest.json'), 'utf8'));
const checks = [];
const pageErrors = [];
const externalRequests = [];
for (const item of manifest.files) {
  const bytes = await readFile(join(directory, item.path));
  expect(bytes.length).toBe(item.bytes);
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(item.sha256);
}
checks.push('Every packaged file matches its manifest byte count and SHA-256.');
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  acceptDownloads: true,
  offline: true,
});
await context.route(/^https?:/, async (route) => {
  externalRequests.push(route.request().url());
  await route.abort();
});
const page = await context.newPage();
page.on('pageerror', (error) => pageErrors.push(error.message));
page.on('request', (request) => {
  if (/^https?:/.test(request.url()) && !externalRequests.includes(request.url()))
    externalRequests.push(request.url());
});
const navigate = async (name) => {
  const link = page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: new RegExp(`^${name}(?:\\s+\\d+)?$`) });
  await link.click();
  await expect(link).toHaveAttribute('aria-current', 'page');
};
let failure;
try {
  await page.goto(pathToFileURL(join(directory, 'START-HERE.html')).href);
  await page.getByRole('link', { name: 'Open AUCTIS demo →', exact: true }).click();
  await expect(page.getByTestId('node-cond_disclosure_adequacy')).toBeVisible();
  expect(page.url().startsWith('file:')).toBe(true);
  expect(
    await page.locator('script[src],script[type="module"],link[rel="stylesheet"]').count(),
  ).toBe(0);
  checks.push(
    'Double-click equivalent launcher → app works on file:// with networking offline; one inline classic script and inline CSS.',
  );
  const tourOpener = page.getByRole('button', { name: 'Tour', exact: true });
  await tourOpener.click();
  const tour = page.locator('.workspace-guide');
  for (let index = 0; index < 8; index += 1) {
    await expect(tour).toBeVisible();
    await expect(tour.locator('.eyebrow')).toContainText(`${index + 1} OF 8`);
    await expect(page.locator('.guide-target')).toHaveCount(1);
    if (index === 1)
      await page.screenshot({ path: join(root, 'screenshots/desktop-file-tour-1440x900.png') });
    await tour
      .getByRole('button', { name: index === 7 ? 'Finish tour' : 'Next', exact: true })
      .click();
  }
  await expect(tour).not.toBeVisible();
  await expect(tourOpener).toBeFocused();
  await expect(page.getByTestId('inspector')).toHaveAttribute(
    'data-entity-id',
    'cond_disclosure_adequacy',
  );
  checks.push(
    'All eight real tour popups run from disk and restore initial selection and opener focus.',
  );
  const colorOpener = page.getByRole('button', { name: 'Colors', exact: true });
  await colorOpener.click();
  const colorGuide = page.getByRole('dialog', { name: 'What the colors mean', exact: true });
  await expect(colorGuide).toBeVisible();
  await expect(colorGuide).toContainText('It does not mean legally correct, verified or approved.');
  await page.keyboard.press('Escape');
  await expect(colorOpener).toBeFocused();
  checks.push(
    'Color legend and native Escape/focus restoration work from disk with legal-role boundaries intact.',
  );
  for (const name of [
    'Decision Path',
    'Arguments',
    'Authorities',
    'Open Questions',
    'Scenario Lab',
    'Activity',
    'Workspace',
  ]) {
    await navigate(name);
    await expect(page.getByTestId('inspector')).toHaveAttribute(
      'data-entity-id',
      'cond_disclosure_adequacy',
    );
  }
  checks.push('All seven routes remain reachable from disk and preserve stable selected identity.');
  await page.getByTestId('node-arg_disclosure_vulnerability').click();
  await page
    .getByTestId('inspector')
    .getByRole('button', { name: /Fictional advisor disclosure note/ })
    .click();
  await expect(page.getByTestId('node-evidence_disclosure')).toBeVisible();
  checks.push('Argument-to-evidence inspection resolves to a real fictional record.');
  await navigate('Scenario Lab');
  const disclosure = page.getByLabel('Disclosure evidence', { exact: true });
  const controller = page.getByLabel('Controller status', { exact: true });
  await page.getByRole('button', { name: 'Adverse disclosure', exact: true }).click();
  await expect(disclosure).toHaveValue('synthetic_adverse');
  await expect(controller).toHaveValue('unknown');
  await page.getByRole('button', { name: 'Compare baseline', exact: true }).click();
  await expect(page.locator('.comparison-heading')).toBeVisible();
  await expect(page.locator('body')).toContainText('arg_disclosure_vulnerability');
  await page.getByRole('button', { name: 'Alternate branch', exact: true }).click();
  await expect(controller).toHaveValue('assumed_noncontroller');
  await expect(disclosure).toHaveValue('synthetic_complete');
  await expect(page.locator('body')).toContainText('Undetermined');
  await page.getByRole('button', { name: 'Undo change', exact: true }).click();
  await expect(disclosure).toHaveValue('synthetic_adverse');
  await expect(controller).toHaveValue('unknown');
  checks.push(
    'Independent scenario premises, comparison, alternate branch and undo work offline without a legal conclusion.',
  );
  await page.reload();
  await expect(disclosure).toHaveValue('synthetic_adverse');
  await page.getByRole('button', { name: 'Restore baseline', exact: true }).click();
  await expect(disclosure).toHaveValue('unknown');
  await expect(controller).toHaveValue('unknown');
  await page.reload();
  await expect(disclosure).toHaveValue('unknown');
  checks.push(
    'This Chromium file origin preserves valid preferences and reset across reload. Other browser file-storage behavior is not assumed.',
  );
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export illustrative summary', exact: true }).click();
  const download = await downloadPromise;
  const summary = await readFile(await download.path(), 'utf8');
  expect(summary).toContain('No verified authorities. No legal advice or backend integration.');
  expect(summary).toContain('unknown');
  checks.push(
    'Real text export downloads from file:// and retains hypothetical/legal-boundary wording.',
  );
  await navigate('Workspace');
  await mkdir(join(root, 'screenshots'), { recursive: true });
  await page.screenshot({ path: join(root, 'screenshots/desktop-file-1440x900.png') });
  await page.setViewportSize({ width: 1024, height: 768 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: join(root, 'screenshots/desktop-file-1024x768.png') });
  expect(pageErrors).toEqual([]);
  expect(externalRequests).toEqual([]);
  checks.push(
    '1440px/1024px file-origin captures saved; no horizontal overflow at1024, page exceptions or external requests.',
  );
} catch (error) {
  failure = error;
} finally {
  await mkdir(join(root, 'docs/reviews'), { recursive: true });
  await writeFile(
    join(root, 'docs/reviews/desktop-package-evidence.json'),
    JSON.stringify(
      {
        passed: !failure,
        browser: await browser.version(),
        mode: 'Actual Chromium file:// navigation with offline=true and HTTP(S) routing blocked; no development server used',
        checks,
        pageErrors,
        externalRequests,
        failure: failure?.message ?? null,
        appSha256: manifest.files.find((item) => item.path === 'AUCTIS.html')?.sha256,
        platform: process.platform,
        architecture: process.arch,
        limitations: [
          `Chromium on ${process.platform}; no physical Windows-device, installed Edge or Safari compatibility claim.`,
          'File storage persistence varies by browser/security mode and after moving the package.',
          'Application behavior was exercised; no legal doctrine validation is claimed.',
        ],
      },
      null,
      2,
    ) + '\n',
  );
  await browser.close();
}
if (failure) throw failure;
console.log(
  `PASS: ${checks.length} portable-package checks; zero external requests and page errors.`,
);
