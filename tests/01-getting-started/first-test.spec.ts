/**
 * MODULE 01 — Getting Started
 *
 * This module covers:
 *  - The anatomy of a Playwright test
 *  - Browser, BrowserContext, and Page objects
 *  - Navigation and basic interactions
 *  - The test runner lifecycle (describe / test / beforeEach / afterEach)
 */

import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';

// ─── 1. Your Very First Test ──────────────────────────────────────────────────
//
// Every test receives a `page` fixture automatically — it is a fresh browser
// tab ready for your commands.

test('01 - navigate to a page and check the title', async ({ page }) => {
  // Navigate to a URL (relative URLs use baseURL from playwright.config.ts)
  await page.goto('https://playwright.dev');

  // Assert that the page title contains a string.
  // `toHaveTitle` automatically retries until it passes or times out.
  await expect(page).toHaveTitle(/Playwright/);
});

// ─── 2. The Browser / Context / Page Hierarchy ────────────────────────────────
//
//  Browser  →  BrowserContext  →  Page
//
//  BrowserContext is like an incognito window: isolated cookies, localStorage,
//  and sessions. You can create many pages inside one context.
//
//  Playwright fixtures give you `browser`, `context`, and `page` for free.

test('02 - open two tabs in the same context', async ({ context }) => {
  const tab1: Page = await context.newPage();
  const tab2: Page = await context.newPage();

  await tab1.goto('https://playwright.dev/docs/intro');
  await tab2.goto('https://playwright.dev/docs/api/class-page');

  // Both tabs share cookies / localStorage from `context`
  console.log('Tab 1 title:', await tab1.title());
  console.log('Tab 2 title:', await tab2.title());

  await expect(tab1).toHaveTitle(/Installation/i);
  await expect(tab2).toHaveTitle(/Page/i);
});

test('03 - open two isolated contexts from the same browser', async ({ browser }) => {
  // Each context is completely independent — like two separate browsers
  const contextA: BrowserContext = await browser.newContext();
  const contextB: BrowserContext = await browser.newContext();

  const pageA: Page = await contextA.newPage();
  const pageB: Page = await contextB.newPage();

  await pageA.goto('https://playwright.dev');
  await pageB.goto('https://playwright.dev');

  // They share nothing — no cookies, no storage
  await expect(pageA).toHaveURL(/playwright\.dev/);
  await expect(pageB).toHaveURL(/playwright\.dev/);

  await contextA.close();
  await contextB.close();
});

// ─── 3. Describe Blocks and Hooks ─────────────────────────────────────────────

test.describe('TodoMVC demo app', () => {
  const TODO_URL = 'https://demo.playwright.dev/todomvc';

  // beforeEach runs before every test inside this describe block
  test.beforeEach(async ({ page }) => {
    await page.goto(TODO_URL);
  });

  test('04 - page loads successfully', async ({ page }) => {
    await expect(page).toHaveURL(/todomvc/); // /#/ hash may be appended by the app
    // The header should be visible
    await expect(page.locator('h1')).toHaveText('todos');
  });

  test('05 - add a todo item', async ({ page }) => {
    const newTodo = page.getByPlaceholder('What needs to be done?');
    await newTodo.fill('Buy groceries');
    await newTodo.press('Enter');

    // The item should now appear in the list
    await expect(page.getByText('Buy groceries')).toBeVisible();
  });

  test('06 - complete a todo item', async ({ page }) => {
    const newTodo = page.getByPlaceholder('What needs to be done?');
    await newTodo.fill('Write tests');
    await newTodo.press('Enter');

    // Click the checkbox to mark it complete
    await page.locator('.todo-list li .toggle').click();

    // The item should have the 'completed' class
    await expect(page.locator('.todo-list li')).toHaveClass(/completed/);
  });

  // afterEach runs after every test — good for cleanup
  test.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus) {
      // Take a screenshot on unexpected failure for debugging
      await page.screenshot({ path: `test-results/failure-${testInfo.title}.png` });
    }
  });
});

// ─── 4. Skipping, Focusing, and Tagging Tests ─────────────────────────────────

// Skip a test (e.g. known broken, waiting for a fix)
test.skip('07 - this test is temporarily skipped', async ({ page }) => {
  await page.goto('https://broken-feature.example.com');
});

// Only run this test — useful during local development (NEVER commit .only!)
// test.only('run just this one', async ({ page }) => { ... });

// Tag a test so you can filter by tag in the CLI: npx playwright test --grep @smoke
test('08 - smoke test: homepage loads @smoke', async ({ page }) => {
  await page.goto('https://playwright.dev');
  await expect(page).toHaveTitle(/Playwright/);
});

// Mark a test as slow — Playwright triples its timeout automatically
test('09 - slow test with extended timeout @regression', async ({ page }) => {
  test.slow(); // triples the configured timeout for this test only
  await page.goto('https://playwright.dev');
  await expect(page).toHaveTitle(/Playwright/);
});

// ─── 5. Conditional test execution ────────────────────────────────────────────

test('10 - run only on Chromium', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'This test is Chromium-specific');
  await page.goto('https://playwright.dev');
  await expect(page).toHaveTitle(/Playwright/);
});
