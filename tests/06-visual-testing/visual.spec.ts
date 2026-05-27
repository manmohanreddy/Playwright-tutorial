/**
 * MODULE 06 — Visual Testing
 *
 * Playwright has built-in screenshot comparison that catches visual regressions.
 * On the first run, snapshots are generated. On subsequent runs, they are
 * compared pixel-by-pixel.
 *
 * This module covers:
 *  - Full-page screenshots
 *  - Element-level screenshots
 *  - toMatchSnapshot (visual regression)
 *  - toHaveScreenshot (Playwright's preferred API)
 *  - Configuring snapshot thresholds
 *  - Tips for stable visual tests
 */

import { test, expect } from '@playwright/test';

const TODO_URL = 'https://demo.playwright.dev/todomvc';

// ─── 1. Manual Screenshots (for debugging / artifacts) ───────────────────────

test('01 - full-page screenshot', async ({ page }) => {
  await page.goto(TODO_URL);

  // fullPage: true scrolls and stitches the entire page
  await page.screenshot({
    path: 'test-results/screenshots/full-page.png',
    fullPage: true,
  });
});

test('02 - element screenshot', async ({ page }) => {
  await page.goto(TODO_URL);

  const heading = page.locator('h1');
  await heading.screenshot({
    path: 'test-results/screenshots/heading.png',
  });
});

test('03 - screenshot with clip region', async ({ page }) => {
  await page.goto(TODO_URL);

  await page.screenshot({
    path: 'test-results/screenshots/clipped.png',
    clip: { x: 0, y: 0, width: 600, height: 300 },
  });
});

test('04 - screenshot with animations disabled', async ({ page }) => {
  await page.goto(TODO_URL);

  // Disabling animations makes screenshots stable
  await page.screenshot({
    path: 'test-results/screenshots/no-animations.png',
    animations: 'disabled',
  });
});

// ─── 2. toHaveScreenshot — Visual Regression Testing ─────────────────────────
//
// On first run: creates a "golden" snapshot file under __snapshots__/
// On subsequent runs: compares against the golden file
//
// To update snapshots: npx playwright test --update-snapshots
// Or the shorthand:    npx playwright test -u

test('05 - page-level visual regression', async ({ page }) => {
  await page.goto(TODO_URL);

  // Add some todos for a consistent state
  const input = page.getByPlaceholder('What needs to be done?');
  await input.fill('Buy groceries');
  await input.press('Enter');
  await input.fill('Walk the dog');
  await input.press('Enter');

  // toHaveScreenshot saves and compares the screenshot
  await expect(page).toHaveScreenshot('todo-with-items.png', {
    // Allow up to 1% of pixels to differ (handles anti-aliasing, font rendering)
    maxDiffPixelRatio: 0.01,

    // Or set an absolute pixel threshold
    // maxDiffPixels: 100,

    // Disable CSS animations for stable screenshots
    animations: 'disabled',
  });
});

test('06 - element-level visual regression', async ({ page }) => {
  await page.goto(TODO_URL);

  const header = page.locator('header');
  await expect(header).toHaveScreenshot('header.png', {
    animations: 'disabled',
  });
});

test('07 - screenshot masking sensitive data', async ({ page }) => {
  await page.goto(TODO_URL);

  // Mask elements that contain dynamic or sensitive content
  // Masked regions appear as magenta boxes in the screenshot
  await expect(page).toHaveScreenshot('masked.png', {
    mask: [page.locator('.todo-count')], // mask the item counter
    animations: 'disabled',
  });
});

// ─── 3. toMatchSnapshot (text, JSON, binary) ──────────────────────────────────
//
// toMatchSnapshot works for any serializable value, not just images.

test('08 - text snapshot', async ({ page }) => {
  await page.goto(TODO_URL);

  const headingText = await page.locator('h1').textContent();
  expect(headingText).toMatchSnapshot('heading-text.txt');
});

test('09 - JSON snapshot for API responses', async ({ request }) => {
  const response = await request.get('https://jsonplaceholder.typicode.com/posts/1');
  const body = await response.json();

  // Snapshot the API response shape — catches breaking changes
  expect(body).toMatchSnapshot('post-response.json');
});

// ─── 4. Tips for Stable Visual Tests ─────────────────────────────────────────

test('10 - tips: wait for fonts, images, and animations', async ({ page }) => {
  await page.goto(TODO_URL);

  // Wait for all images to load before screenshotting
  await page.waitForLoadState('networkidle');

  // Disable animations in playwright.config.ts for ALL tests:
  //   use: { screenshot: { animations: 'disabled' } }

  // Use a fixed viewport in playwright.config.ts:
  //   use: { viewport: { width: 1280, height: 720 } }

  // For web fonts: add a CSS override in your test setup:
  // await page.addStyleTag({ content: '* { font-family: Arial !important; }' });

  await expect(page).toHaveScreenshot('stable-screenshot.png', {
    animations: 'disabled',
  });
});

test('11 - tips: hide dynamic content with CSS', async ({ page }) => {
  await page.goto(TODO_URL);

  // Hide elements with dynamic content (timestamps, live counters) via CSS
  await page.addStyleTag({
    content: '.timestamp, .live-data { visibility: hidden !important; }',
  });

  await expect(page).toHaveScreenshot('hidden-dynamic.png', {
    animations: 'disabled',
  });
});

// ─── 5. Configuring Visual Tests in playwright.config.ts ─────────────────────
//
// Add these to your config for project-wide settings:
//
// expect: {
//   toHaveScreenshot: {
//     maxDiffPixelRatio: 0.01,
//     animations: 'disabled',
//     scale: 'css',          // 'css' (default) or 'device'
//   },
//   toMatchSnapshot: {
//     maxDiffPixelRatio: 0.01,
//   },
// },
//
// Snapshots are stored per-project to handle cross-browser differences:
//   tests/06-visual-testing/__snapshots__/visual.spec.ts-snapshots/
//     05-page-level-visual-regression-chromium-linux.png
//     05-page-level-visual-regression-firefox-linux.png
