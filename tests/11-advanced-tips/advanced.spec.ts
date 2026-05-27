/**
 * MODULE 11 — Advanced Tips & Tricks
 *
 * This module collects the real-world tips that experienced Playwright
 * engineers use every day. These are the things you find after weeks of
 * reading docs, GitHub issues, and blog posts — condensed here.
 *
 *  - Parallel execution control
 *  - Data-driven tests (parameterized)
 *  - Test tagging and filtering
 *  - Retry strategies
 *  - Tracing and debugging
 *  - evaluate() and CDP
 *  - Accessibility testing
 *  - Mobile emulation
 *  - Geolocation and permissions
 *  - Dark mode / color scheme
 *  - Timezone override
 *  - Component testing (overview)
 *  - CI/CD configuration tips
 */

import { test, expect } from '@playwright/test';

const TODO_URL = 'https://demo.playwright.dev/todomvc';

// ─── 1. Parallel Execution Control ────────────────────────────────────────────
//
// By default, tests within a file run sequentially, files run in parallel.

test.describe.configure({ mode: 'parallel' }); // run tests in THIS describe in parallel

test.describe('Parallel group', () => {
  test('01 - runs in parallel with 02 and 03', async ({ page }) => {
    await page.goto(TODO_URL);
    await expect(page.locator('h1')).toHaveText('todos');
  });

  test('02 - runs in parallel with 01 and 03', async ({ page }) => {
    await page.goto(TODO_URL);
    await expect(page.locator('h1')).toBeVisible();
  });

  test('03 - runs in parallel with 01 and 02', async ({ page }) => {
    await page.goto(TODO_URL);
    await expect(page).toHaveTitle(/TodoMVC/i);
  });
});

// Force sequential execution (e.g. tests that share a database row):
// test.describe.configure({ mode: 'serial' });

// ─── 2. Data-Driven / Parameterized Tests ─────────────────────────────────────

const BROWSERS_TO_TEST = ['chromium', 'firefox', 'webkit'];

// Option A: loop over data and create tests dynamically
const todoItems = [
  { title: 'Buy groceries', priority: 'high' },
  { title: 'Walk the dog', priority: 'medium' },
  { title: 'Read a book', priority: 'low' },
];

for (const item of todoItems) {
  test(`04 - parameterized: add todo "${item.title}" (${item.priority})`, async ({ page }) => {
    await page.goto(TODO_URL);
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill(item.title);
    await input.press('Enter');
    await expect(page.getByText(item.title)).toBeVisible();
  });
}

// ─── 3. Test Tagging and Filtering ────────────────────────────────────────────
//
// Tag tests using @tagName in the test title.
// Run tagged tests: npx playwright test --grep @smoke
// Exclude tags:     npx playwright test --grep-invert @slow

test('05 - smoke test @smoke @regression', async ({ page }) => {
  await page.goto(TODO_URL);
  await expect(page.locator('h1')).toBeVisible();
});

test('06 - regression test @regression', async ({ page }) => {
  await page.goto(TODO_URL);
  const input = page.getByPlaceholder('What needs to be done?');
  await input.fill('Tagged test');
  await input.press('Enter');
  await expect(page.getByText('Tagged test')).toBeVisible();
});

test('07 - slow e2e test @slow @e2e', async ({ page }) => {
  test.slow(); // automatically triples the timeout
  await page.goto(TODO_URL);
  await expect(page).toHaveTitle(/TodoMVC/i);
});

// ─── 4. Retry Strategies ──────────────────────────────────────────────────────

test('08 - retry: run cleanup on last retry only', async ({ page }, testInfo) => {
  // testInfo.retry is 0 on first attempt, 1 on first retry, etc.
  const isLastRetry = testInfo.retry === testInfo.project.retries;

  if (isLastRetry) {
    console.log('This is the last retry — performing extra cleanup');
  }

  await page.goto(TODO_URL);
  await expect(page.locator('h1')).toBeVisible();
});

// ─── 5. Tracing — Diagnose Failures ──────────────────────────────────────────
//
// Configured in playwright.config.ts:
//   use: { trace: 'on-first-retry' }
//
// Manual control:

test('09 - start/stop trace manually', async ({ page, context }) => {
  await context.tracing.start({ screenshots: true, snapshots: true });

  await page.goto(TODO_URL);
  await page.getByPlaceholder('What needs to be done?').fill('Traced action');

  await context.tracing.stop({ path: 'test-results/traces/manual-trace.zip' });
  // View: npx playwright show-trace test-results/traces/manual-trace.zip
});

// ─── 6. evaluate() — Run Arbitrary JavaScript in the Page ─────────────────────

test('10 - evaluate and evaluateHandle', async ({ page }) => {
  await page.goto(TODO_URL);

  // evaluate runs JS in the browser context and returns a serializable value
  const title = await page.evaluate(() => document.title);
  expect(title).toContain('TodoMVC');

  // Pass values from Node.js into the browser
  const result = await page.evaluate((data) => {
    return `${data.prefix}: ${data.value}`;
  }, { prefix: 'Playwright', value: 'rocks' });
  expect(result).toBe('Playwright: rocks');

  // evaluateHandle returns a JSHandle (reference to a browser object)
  // Useful for complex DOM manipulation
  const bodyHandle = await page.evaluateHandle(() => document.body);
  const tagName = await bodyHandle.evaluate((el) => el.tagName);
  expect(tagName).toBe('BODY');
  await bodyHandle.dispose();
});

// ─── 7. expose functions: call Node.js from the browser ───────────────────────

test('11 - exposeFunction: bridge browser and Node.js', async ({ page }) => {
  // Expose a Node.js function to the browser under window.myFunc
  await page.exposeFunction('myFunc', (x: number) => x * 2);

  await page.goto(TODO_URL);

  const doubled = await page.evaluate(async () => {
    return (window as any).myFunc(21);
  });

  expect(doubled).toBe(42);
});

// ─── 8. Accessibility Testing ─────────────────────────────────────────────────
//
// @axe-core/playwright integrates axe-core for automated a11y checks.
// Install: npm install --save-dev @axe-core/playwright

test('12 - accessibility snapshot test', async ({ page }) => {
  await page.goto(TODO_URL);

  // Playwright's built-in ARIA snapshot
  const ariaSnapshot = await page.locator('body').ariaSnapshot();
  console.log('ARIA snapshot:', ariaSnapshot.substring(0, 200));

  // For full axe-core scanning (after installing @axe-core/playwright):
  // import AxeBuilder from '@axe-core/playwright';
  // const accessibilityScanResults = await new AxeBuilder({ page }).analyze();
  // expect(accessibilityScanResults.violations).toEqual([]);
});

// ─── 9. Mobile Emulation ──────────────────────────────────────────────────────
//
// Configured per-project in playwright.config.ts using `devices`.
// You can also override per-test:

test('13 - mobile emulation in a single test', async ({ browser }) => {
  const { devices } = require('@playwright/test');
  const iPhone = devices['iPhone 13'];

  const context = await browser.newContext({
    ...iPhone,
    // locale: 'en-US',
    // colorScheme: 'dark',
  });
  const page = await context.newPage();

  await page.goto(TODO_URL);
  // Page is now rendered at iPhone 13 viewport and user agent
  await expect(page.locator('h1')).toBeVisible();

  await context.close();
});

// ─── 10. Geolocation, Timezone, Locale ────────────────────────────────────────

test('14 - geolocation: mock GPS coordinates', async ({ browser }) => {
  const context = await browser.newContext({
    geolocation: { latitude: 37.7749, longitude: -122.4194 }, // San Francisco
    permissions: ['geolocation'],
  });
  const page = await context.newPage();
  await page.goto(TODO_URL);

  const coords = await page.evaluate(() =>
    new Promise<GeolocationCoordinates>((resolve, reject) =>
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve(pos.coords as GeolocationCoordinates),
        reject
      )
    )
  );

  expect(coords.latitude).toBeCloseTo(37.7749, 1);
  await context.close();
});

test('15 - timezone: override the browser timezone', async ({ browser }) => {
  const context = await browser.newContext({
    timezoneId: 'America/New_York',
  });
  const page = await context.newPage();
  await page.goto(TODO_URL);

  const tz = await page.evaluate(() =>
    Intl.DateTimeFormat().resolvedOptions().timeZone
  );
  expect(tz).toBe('America/New_York');

  await context.close();
});

test('16 - locale: change browser language', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'fr-FR' });
  const page = await context.newPage();
  await page.goto(TODO_URL);

  const locale = await page.evaluate(() => navigator.language);
  expect(locale).toBe('fr-FR');

  await context.close();
});

// ─── 11. Dark Mode / Color Scheme ─────────────────────────────────────────────

test('17 - dark mode emulation', async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: 'dark' });
  const page = await context.newPage();
  await page.goto(TODO_URL);

  // Test that dark-mode styles are applied
  const bodyBg = await page.evaluate(() =>
    getComputedStyle(document.body).backgroundColor
  );
  console.log('Dark mode body background:', bodyBg);

  await context.close();
});

// ─── 12. Reduced Motion ───────────────────────────────────────────────────────

test('18 - reduced motion for users with vestibular disorders', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(TODO_URL);

  await expect(page.locator('h1')).toBeVisible();
  await context.close();
});

// ─── 13. JavaScript Console Monitoring ────────────────────────────────────────

test('19 - monitor console errors', async ({ page }) => {
  const consoleErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  page.on('pageerror', (error) => {
    consoleErrors.push(error.message);
  });

  await page.goto(TODO_URL);

  // Fail the test if there are unexpected JS errors
  expect(consoleErrors, `Console errors found: ${consoleErrors.join(', ')}`).toHaveLength(0);
});

// ─── 14. Network Request Recording ────────────────────────────────────────────

test('20 - record all network requests', async ({ page }) => {
  const requests: string[] = [];

  page.on('request', (req) => {
    requests.push(`${req.method()} ${req.url()}`);
  });

  page.on('response', (res) => {
    if (!res.ok()) {
      console.warn(`Non-OK response: ${res.status()} ${res.url()}`);
    }
  });

  await page.goto(TODO_URL);
  console.log('Total requests:', requests.length);
  console.log('First 5:', requests.slice(0, 5));
});

// ─── 15. Performance Metrics ──────────────────────────────────────────────────

test('21 - measure page load performance', async ({ page }) => {
  await page.goto(TODO_URL, { waitUntil: 'load' });

  // Web Vitals via JS
  const metrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    return {
      domContentLoaded: Math.round(nav.domContentLoadedEventEnd - nav.startTime),
      loadComplete: Math.round(nav.loadEventEnd - nav.startTime),
      domInteractive: Math.round(nav.domInteractive - nav.startTime),
    };
  });

  console.log('Performance metrics:', metrics);

  // Assert load time is under a threshold
  expect(metrics.loadComplete, 'Page should load in under 5s').toBeLessThan(5000);
});

// ─── 16. CI/CD Tips ──────────────────────────────────────────────────────────
//
// GitHub Actions example (save as .github/workflows/playwright.yml):
//
// name: Playwright Tests
// on: [push, pull_request]
// jobs:
//   test:
//     timeout-minutes: 60
//     runs-on: ubuntu-latest
//     steps:
//       - uses: actions/checkout@v4
//       - uses: actions/setup-node@v4
//         with:
//           node-version: lts/*
//       - name: Install dependencies
//         run: npm ci
//       - name: Install Playwright Browsers
//         run: npx playwright install --with-deps
//       - name: Run Playwright tests
//         run: npx playwright test
//       - uses: actions/upload-artifact@v4
//         if: ${{ !cancelled() }}
//         with:
//           name: playwright-report
//           path: playwright-report/
//           retention-days: 30
