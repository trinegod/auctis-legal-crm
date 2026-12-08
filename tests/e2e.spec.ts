import { expect, test, type Page, type Locator } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, readFile } from 'node:fs/promises';
import { assertPrivateQaPath } from './private-qa-paths';

// Generated evidence never overwrites the tracked historical screenshots.
const captures = process.env.AUCTIS_FICTIONAL_QA_OUTPUT
  ? assertPrivateQaPath(process.env.AUCTIS_FICTIONAL_QA_OUTPUT)
  : 'test-results/fictional-captures';

const inspector = (page: Page) => page.getByTestId('inspector');
const node = (page: Page, id: string) => page.getByTestId(`node-${id}`);
const navLink = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: new RegExp(`^${name}(?:\\s+\\d+)?$`) });
const navigate = async (page: Page, name: string) => {
  await navLink(page, name).click();
};
async function tabTo(page: Page, target: Locator) {
  for (let count = 0; count < 150; count += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(
    `Keyboard traversal could not reach ${(await target.getAttribute('aria-label')) ?? (await target.textContent())}`,
  );
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Explore fictional example', exact: true }).click();
});

test('question-first entry, truthful labels, and graph selection share a stable inspector identity', async ({
  page,
}) => {
  await expect(page.getByText('Hypothetical demo data', { exact: true }).first()).toBeVisible();
  await expect(
    page.getByText('Provisional — attorney review required', { exact: true }).first(),
  ).toBeVisible();
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_disclosure_adequacy');
  await node(page, 'cond_controller_status').click();
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_controller_status');
  await expect(inspector(page)).toContainText('Controller status');
  await node(page, 'cond_disclosure_adequacy').click();
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_disclosure_adequacy');
  await expect(inspector(page)).toContainText('Disclosure adequacy');
});

test('selection remains coherent through Decision Path and browser back/forward', async ({
  page,
}) => {
  await node(page, 'cond_controller_status').click();
  await navigate(page, 'Decision Path');
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_controller_status');
  await expect(page.getByText(/MFW/).first()).toBeVisible();
  await expect(page.getByText(/Corwin/).first()).toBeVisible();
  await navigate(page, 'Arguments');
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_controller_status');
  await page.goBack();
  await expect(page).toHaveURL(/decision/);
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_controller_status');
  await page.goForward();
  await expect(page).toHaveURL(/arguments/);
  await navigate(page, 'Workspace');
  await expect(node(page, 'cond_controller_status')).toHaveAttribute('aria-pressed', 'true');
});

test('independent synthetic controls, comparison, undo, reset and reload', async ({ page }) => {
  await navigate(page, 'Scenario Lab');
  const controller = page.getByLabel('Controller status', { exact: true });
  const disclosure = page.getByLabel('Disclosure evidence', { exact: true });
  await expect(controller).toHaveValue('unknown');
  await expect(disclosure).toHaveValue('unknown');
  await disclosure.selectOption('synthetic_adverse');
  await expect(controller).toHaveValue('unknown');
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_disclosure_adequacy');
  await expect(page.locator('body')).toContainText('Undetermined');
  await page.getByRole('button', { name: 'Compare baseline', exact: true }).click();
  await expect(page.locator('body')).toContainText('cond_disclosure_adequacy');
  await expect(page.locator('body')).toContainText('arg_disclosure_vulnerability');
  await expect(page.locator('body')).toContainText('question_missing_disclosure');
  await controller.selectOption('assumed_noncontroller');
  await expect(disclosure).toHaveValue('synthetic_adverse');
  await page.getByRole('button', { name: 'Undo change', exact: true }).click();
  await expect(controller).toHaveValue('unknown');
  await expect(disclosure).toHaveValue('synthetic_adverse');
  await page.reload();
  await page.getByRole('button', { name: 'Explore fictional example', exact: true }).click();
  await expect(disclosure).toHaveValue('synthetic_adverse');
  await page.getByRole('button', { name: 'Restore baseline', exact: true }).click();
  await expect(controller).toHaveValue('unknown');
  await expect(disclosure).toHaveValue('unknown');
  await page.reload();
  await page.getByRole('button', { name: 'Explore fictional example', exact: true }).click();
  await expect(controller).toHaveValue('unknown');
  await expect(disclosure).toHaveValue('unknown');
});

test('curated alternate branch updates both inputs without resolving missing predicates', async ({
  page,
}) => {
  await navigate(page, 'Scenario Lab');
  await page.getByRole('button', { name: 'Alternate branch', exact: true }).click();
  await expect(page.getByLabel('Controller status', { exact: true })).toHaveValue(
    'assumed_noncontroller',
  );
  await expect(page.getByLabel('Disclosure evidence', { exact: true })).toHaveValue(
    'synthetic_complete',
  );
  await expect(page.locator('body')).toContainText('Undetermined');
  await navigate(page, 'Decision Path');
  await expect(page.locator('body')).toContainText(/attorney/i);
  await navigate(page, 'Scenario Lab');
  await expect(page.getByLabel('Controller status', { exact: true })).toHaveValue(
    'assumed_noncontroller',
  );
  await expect(page.getByLabel('Disclosure evidence', { exact: true })).toHaveValue(
    'synthetic_complete',
  );
});

for (const [label, value] of [
  ['malformed JSON', '{"version":'],
  [
    'unsupported schema version',
    JSON.stringify({
      version: 99,
      inputs: {
        controllerStatus: 'assumed_noncontroller',
        materialDisclosureEvidence: 'synthetic_complete',
      },
    }),
  ],
  [
    'unknown input values',
    JSON.stringify({
      version: 1,
      inputs: {
        controllerStatus: 'verified_controller',
        materialDisclosureEvidence: 'synthetic_complete',
      },
    }),
  ],
]) {
  test(`persistence safely recovers from ${label}`, async ({ page }) => {
    await page.evaluate(
      (saved) => localStorage.setItem('auctis.demo.preferences.v1', saved),
      value,
    );
    await page.reload();
    await page.getByRole('button', { name: 'Explore fictional example', exact: true }).click();
    await navigate(page, 'Scenario Lab');
    await expect(page.getByLabel('Controller status', { exact: true })).toHaveValue('unknown');
    await expect(page.getByLabel('Disclosure evidence', { exact: true })).toHaveValue('unknown');
    await expect(page.locator('body')).toContainText('Baseline restored');
    await expect(page.locator('body')).toContainText('Undetermined');
  });
}

test('unverified authority and missing passage never appear as verified court text', async ({
  page,
}) => {
  await navigate(page, 'Authorities');
  await node(page, 'authority_corwin').click();
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'authority_corwin');
  await expect(inspector(page)).toContainText('No verified source passage attached');
  await expect(inspector(page)).toContainText(/not verified|unverified/i);
  await expect(inspector(page)).toContainText(/what would verify|verification requires|to verify/i);
});

test('argument trace leads to its own fictional evidence and returns coherently', async ({
  page,
}) => {
  await navigate(page, 'Arguments');
  await node(page, 'arg_disclosure_vulnerability').click();
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'arg_disclosure_vulnerability');
  await expect(inspector(page)).toContainText(/undermin|challenge/i);
  await inspector(page)
    .getByRole('button', { name: /Fictional advisor disclosure note/ })
    .click();
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'evidence_disclosure');
  await expect(inspector(page)).toContainText(/synthetic|fictional/i);
  await inspector(page).getByRole('button', { name: 'View source node', exact: true }).click();
  await expect(node(page, 'evidence_disclosure')).toBeVisible();
  await expect(node(page, 'evidence_disclosure')).toBeFocused();
  await inspector(page)
    .getByRole('button', { name: 'Back to previous inspection', exact: true })
    .click();
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'arg_disclosure_vulnerability');
});

test('outline provides keyboard operation and visible selection', async ({ page }) => {
  await page.getByRole('button', { name: 'Outline', exact: true }).click();
  const control = node(page, 'cond_controller_status');
  await control.focus();
  await expect(control).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_controller_status');
  await node(page, 'cond_disclosure_adequacy').focus();
  await page.keyboard.press('Space');
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_disclosure_adequacy');
});

test('keyboard-only scenario flow works at 1024px with inspector present', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await tabTo(page, navLink(page, 'Scenario Lab'));
  await page.keyboard.press('Enter');
  const disclosure = page.getByLabel('Disclosure evidence', { exact: true });
  await tabTo(page, disclosure);
  // Native select type-ahead works without platform-specific popup handling.
  await page.keyboard.press('s');
  await page.keyboard.press('Tab');
  await expect(disclosure).toHaveValue('synthetic_adverse');
  const reset = page.getByRole('button', { name: 'Restore baseline', exact: true });
  await tabTo(page, reset);
  await page.keyboard.press('Enter');
  await expect(disclosure).toHaveValue('unknown');
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_disclosure_adequacy');
});

test('search empty/result/Escape states select a real record', async ({ page }) => {
  const search = page.getByRole('textbox', { name: 'Find in this demo' });
  await search.fill('zzzzzzzzzz');
  await expect(page.getByText('No matching items. Try “disclosure”.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(search).toHaveValue('');
  await search.fill('Disclosure adequacy');
  await page
    .locator('.search-results')
    .getByRole('button', { name: /Disclosure adequacy/ })
    .click();
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_disclosure_adequacy');
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();
});

test('prototype dialog handles Escape and returns focus to its opener', async ({ page }) => {
  const opener = page.getByRole('button', { name: 'About this local demo', exact: true });
  await opener.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText('No legal advice');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(opener).toBeFocused();
  const sidebarOpener = page.getByRole('button', { name: 'About this prototype', exact: true });
  await sidebarOpener.click();
  await page.getByRole('button', { name: 'Return to workspace', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(sidebarOpener).toBeFocused();
  await opener.click();
  await page.getByRole('button', { name: 'Close prototype details', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test('skip link retains the current route and focuses the main workspace', async ({ page }) => {
  await navigate(page, 'Scenario Lab');
  const skip = page.getByRole('link', { name: 'Skip to reasoning workspace', exact: true });
  await skip.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/scenarios/);
  await expect(page.locator('.view-container')).toBeFocused();
});

test('768px stacked fallback reveals the newly selected inspector', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await node(page, 'cond_controller_status').click();
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_controller_status');
  await expect
    .poll(async () => {
      const bounds = await inspector(page).boundingBox();
      return bounds !== null && bounds.y >= -2 && bounds.y < 150;
    })
    .toBe(true);
});

test('inspector toggle recovers the same selection and source verification details expand', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Hide inspector', exact: true }).click();
  await expect(inspector(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Show inspector', exact: true }).click();
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_disclosure_adequacy');
  await inspector(page).getByText('What would verify this?', { exact: true }).click();
  await expect(
    inspector(page).getByText('Matching words to a source does not establish legal support.', {
      exact: true,
    }),
  ).toBeVisible();
});

test('session activity records changes and links directly to affected reasoning', async ({
  page,
}) => {
  await navigate(page, 'Scenario Lab');
  await page.getByRole('button', { name: 'Adverse disclosure', exact: true }).click();
  await navigate(page, 'Activity');
  await expect(
    page.getByRole('heading', { name: 'Applied adverse disclosure scenario', exact: true }),
  ).toBeVisible();
  await page
    .locator('.activity-list')
    .getByRole('button', { name: 'Disclosure adequacy', exact: true })
    .click();
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_disclosure_adequacy');
  await expect(inspector(page)).toContainText('Fictional concern raised');
});

test('local export is explicitly illustrative and accurately includes scenario inputs', async ({
  page,
}, testInfo) => {
  await navigate(page, 'Scenario Lab');
  await page.getByRole('button', { name: 'Alternate branch', exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export illustrative summary', exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('AUCTIS-ILLUSTRATIVE-summary.txt');
  const path = testInfo.outputPath('summary.txt');
  await download.saveAs(path);
  const text = await readFile(path, 'utf8');
  expect(text).toContain('ILLUSTRATIVE DEMO ONLY');
  expect(text).toContain('No verified authorities. No legal advice or backend integration.');
  expect(text).toContain('assumed_noncontroller');
  expect(text).toContain('synthetic_complete');
});

test('all primary routes render real content without losing global matter or selection', async ({
  page,
}) => {
  for (const name of [
    'Decision Path',
    'Arguments',
    'Authorities',
    'Open Questions',
    'Scenario Lab',
    'Activity',
    'Workspace',
  ]) {
    await navigate(page, name);
    await expect(navLink(page, name)).toHaveAttribute('aria-current', 'page');
    await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_disclosure_adequacy');
    await expect(page.locator('main')).not.toBeEmpty();
    await expect(page.locator('body')).toContainText('Harborpoint');
  }
});

test('core fixture interactions remain operational offline and produce no errors or external requests', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  const external: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('request', (request) => {
    if (/^https?:/.test(request.url()) && new URL(request.url()).hostname !== '127.0.0.1')
      external.push(request.url());
  });
  await page.reload();
  await page.getByRole('button', { name: 'Explore fictional example', exact: true }).click();
  await context.setOffline(true);
  await node(page, 'cond_controller_status').click();
  await navigate(page, 'Scenario Lab');
  await page.getByRole('button', { name: 'Adverse disclosure', exact: true }).click();
  await expect(page.getByLabel('Disclosure evidence', { exact: true })).toHaveValue(
    'synthetic_adverse',
  );
  await navigate(page, 'Decision Path');
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_controller_status');
  await context.setOffline(false);
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

for (const name of [
  'Workspace',
  'Decision Path',
  'Arguments',
  'Authorities',
  'Open Questions',
  'Scenario Lab',
  'Activity',
]) {
  test(`axe WCAG 2.2 AA review: ${name}`, async ({ page }) => {
    if (name !== 'Workspace') await navigate(page, name);
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(result.violations).toEqual([]);
  });
}

for (const [width, height] of [
  [1440, 900],
  [1920, 1080],
  [1280, 800],
  [1024, 768],
  [768, 900],
]) {
  test(`desktop/fallback visual evidence and no page overflow ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await expect(page.locator('body')).toContainText('Hypothetical demo data');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);
    await mkdir(captures, { recursive: true });
    await page.screenshot({ path: `${captures}/workspace-${width}x${height}.png` });
    await navigate(page, 'Scenario Lab');
    await expect(page.getByLabel('Controller status', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Alternate branch', exact: true }).click();
    await page.screenshot({ path: `${captures}/scenario-${width}x${height}.png` });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1),
    ).toBe(false);
  });
}

test('reduced motion keeps all essential state changes understandable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.getByRole('button', { name: 'Explore fictional example', exact: true }).click();
  await navigate(page, 'Scenario Lab');
  await page.getByRole('button', { name: 'Adverse disclosure', exact: true }).click();
  await expect(page.getByLabel('Disclosure evidence', { exact: true })).toHaveValue(
    'synthetic_adverse',
  );
  await expect(page.locator('body')).toContainText('Undetermined');
  const animated = await page.evaluate(
    () => document.getAnimations().filter((animation) => animation.playState === 'running').length,
  );
  expect(animated).toBe(0);
});

const tourTitles = [
  'Start with the question',
  'Follow a condition',
  'Read why it matters',
  'Check what the source provides',
  'Keep unresolved questions visible',
  'Return with your context intact',
];

test('guided tour explains all six steps without changing inputs and restores the starting context', async ({
  page,
}) => {
  await navigate(page, 'Scenario Lab');
  await page.getByRole('button', { name: 'Adverse disclosure', exact: true }).click();
  await page.getByRole('button', { name: 'Hide inspector', exact: true }).click();
  const preferences = await page.evaluate(() => localStorage.getItem('auctis.demo.preferences.v1'));
  const opener = page.getByRole('button', { name: 'Tour', exact: true });
  await opener.click();
  const dialog = page.locator('.workspace-guide');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Back', exact: true })).toBeDisabled();
  for (const [index, title] of tourTitles.entries()) {
    await expect(dialog.getByRole('heading', { name: title, exact: true })).toBeVisible();
    await expect(page.locator('.guide-target')).toHaveCount(1);
    expect(await page.evaluate(() => localStorage.getItem('auctis.demo.preferences.v1'))).toBe(
      preferences,
    );
    if (index === 2) {
      const readStep = dialog.getByRole('button', { name: 'Read guide step', exact: true });
      if (await readStep.isVisible()) await readStep.click();
      await expect(inspector(page)).toBeVisible();
      await dialog.getByRole('button', { name: 'Back', exact: true }).click();
      await expect(dialog.getByRole('heading', { name: tourTitles[1], exact: true })).toBeVisible();
      await dialog.getByRole('button', { name: 'Next', exact: true }).click();
      await expect(dialog.getByRole('heading', { name: title, exact: true })).toBeVisible();
    }
    if (index < tourTitles.length - 1)
      await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  }
  await dialog.getByRole('button', { name: 'Finish tour', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(navLink(page, 'Scenario Lab')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByLabel('Disclosure evidence', { exact: true })).toHaveValue(
    'synthetic_adverse',
  );
  await expect(page.getByRole('button', { name: 'Show inspector', exact: true })).toBeVisible();
  await expect(opener).toBeFocused();
  await expect(page.locator('.guide-target')).toHaveCount(0);
});

test('guided tour early Escape and close restore route selection and opener focus', async ({
  page,
}) => {
  await node(page, 'cond_controller_status').click();
  await navigate(page, 'Arguments');
  const opener = page.getByRole('button', { name: 'Tour', exact: true });
  for (const exit of ['Escape', 'Close']) {
    await opener.click();
    const dialog = page.locator('.workspace-guide');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Next', exact: true }).click();
    if (exit === 'Escape') await page.keyboard.press('Escape');
    else await dialog.getByRole('button', { name: 'Close guided tour', exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(navLink(page, 'Arguments')).toHaveAttribute('aria-current', 'page');
    await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_controller_status');
    await expect(opener).toBeFocused();
    await expect(page.locator('.guide-target')).toHaveCount(0);
  }
});

test('nonmodal guide permits background keyboard access at1024 and advances with keyboard input', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  const opener = page.getByRole('button', { name: 'Tour', exact: true });
  await tabTo(page, opener);
  await page.keyboard.press('Enter');
  const dialog = page.locator('.workspace-guide');
  await expect(dialog.getByRole('heading', { name: tourTitles[0], exact: true })).toBeFocused();
  // Intentional onboarding change: the six-step guide is nonmodal. Native Help
  // and source readers retain their separate focus traps; workspace controls remain usable.
  await expect(dialog).toHaveAttribute('aria-modal', 'false');
  const backgroundLink = navLink(page, 'Authorities');
  await tabTo(page, backgroundLink);
  await expect(backgroundLink).toBeFocused();
  await expect(dialog).toBeVisible();
  await tabTo(page, dialog.getByRole('button', { name: 'Next', exact: true }));
  await page.keyboard.press('Space');
  await expect(dialog.getByRole('heading', { name: tourTitles[1], exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
});

test('color guide states role boundaries and both new dialogs pass axe with focus restoration', async ({
  page,
}) => {
  const opener = page.getByRole('button', { name: 'Colors', exact: true });
  for (const exit of ['Escape', 'Return to workspace', 'Close color guide']) {
    await opener.click();
    const dialog = page.getByRole('dialog', { name: 'What the colors mean', exact: true });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('It does not mean legally correct, verified or approved.');
    await expect(dialog).toContainText('It does not mean the matter fails.');
    for (const color of ['Blue', 'Amber', 'Green', 'Coral', 'Gray'])
      await expect(dialog.getByText(color, { exact: true })).toBeVisible();
    if (exit === 'Escape') {
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
            .analyze()
        ).violations,
      ).toEqual([]);
      await page.keyboard.press('Escape');
    } else await dialog.getByRole('button', { name: exit, exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(opener).toBeFocused();
  }
  await page.getByRole('button', { name: 'Tour', exact: true }).click();
  await expect(page.locator('.workspace-guide')).toBeVisible();
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze()
    ).violations,
  ).toEqual([]);
});

for (const [width, height] of [
  [1920, 1080],
  [1440, 900],
  [1280, 800],
  [1024, 768],
  [768, 900],
]) {
  test(`guided popup layout remains readable at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.getByRole('button', { name: 'Tour', exact: true }).click();
    const dialog = page.locator('.workspace-guide');
    await dialog.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(dialog.getByRole('heading', { name: tourTitles[1], exact: true })).toBeVisible();
    const bounds = await dialog.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.y).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 1);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(height + 1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    await mkdir(captures, { recursive: true });
    await page.screenshot({ path: `${captures}/tour-${width}x${height}.png` });
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Colors', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'What the colors mean' })).toBeVisible();
    await page.screenshot({ path: `${captures}/colors-${width}x${height}.png` });
  });
}

test('phase2c: fictional inspector identity remains aligned and follows selection at desktop widths', async ({
  page,
}) => {
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.getByRole('button', { name: 'Explore fictional example', exact: true }).click();
    const bar = page.locator('.inspector-bar');
    const toolbar = page.locator('.canvas-toolbar');
    const barBox = await bar.boundingBox();
    const toolbarBox = await toolbar.boundingBox();
    expect(Math.abs(barBox!.y - toolbarBox!.y)).toBeLessThanOrEqual(1);
    await expect(bar).toContainText('FICTIONAL DEMO · INSPECTOR');
    await expect(bar.locator('strong')).toHaveText('Disclosure adequacy');
    const control = node(page, 'cond_controller_status');
    const box = await control.boundingBox();
    expect(box!.y + box!.height / 2).toBeLessThan(height);
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await expect(bar.locator('strong')).toHaveText('Controller status');
    const bounds = await bar.locator('strong').boundingBox();
    expect(bounds!.y).toBeGreaterThanOrEqual(barBox!.y);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(barBox!.y + barBox!.height);
  }
});

test('phase2c: short fictional workspace preserves keyboard inspection, history and scenario controls', async ({
  page,
}) => {
  await page.setViewportSize({ width: 720, height: 450 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const outline = page.getByRole('button', { name: 'Outline', exact: true });
  await tabTo(page, outline);
  await page.keyboard.press('Enter');
  const control = node(page, 'cond_controller_status');
  await tabTo(page, control);
  await page.keyboard.press('Enter');
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_controller_status');
  const identity = page.locator('.inspector-selection-context');
  await expect(identity).toContainText('Controller status');
  await expect(identity).toBeInViewport({ ratio: 1 });
  const back = inspector(page).getByRole('button', {
    name: 'Back to previous inspection',
    exact: true,
  });
  await tabTo(page, back);
  await page.keyboard.press('Enter');
  await expect(inspector(page)).toHaveAttribute('data-entity-id', 'cond_disclosure_adequacy');
  await expect(identity).toContainText('Disclosure adequacy');
  await tabTo(page, navLink(page, 'Scenario Lab'));
  await page.keyboard.press('Enter');
  const evidence = page.getByLabel('Disclosure evidence', { exact: true });
  const adverse = page.getByRole('button', { name: 'Adverse disclosure', exact: true });
  await tabTo(page, adverse);
  await page.keyboard.press('Enter');
  await expect(evidence).toHaveValue('synthetic_adverse');
  const restore = page.getByRole('button', { name: 'Restore baseline', exact: true });
  await tabTo(page, restore);
  await page.keyboard.press('Enter');
  await expect(evidence).toHaveValue('unknown');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
});
