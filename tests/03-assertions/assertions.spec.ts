/**
 * MODULE 03 — Assertions
 *
 * Playwright's `expect` is powered by an auto-retry engine. Every assertion
 * keeps re-checking the DOM until it passes or the timeout expires.
 * This eliminates almost all flakiness from race conditions.
 *
 * This module covers:
 *  - Page assertions (URL, title)
 *  - Locator assertions (visible, text, count, etc.)
 *  - Soft assertions (collect multiple failures before failing the test)
 *  - Custom assertion messages
 *  - Polling / waiting helpers
 *  - Network response assertions (in API testing module too)
 */

import { test, expect } from '@playwright/test';

const TODO_URL = 'https://demo.playwright.dev/todomvc';

test.describe('Page Assertions', () => {
  test('01 - toHaveURL', async ({ page }) => {
    await page.goto(TODO_URL);
    // App appends /#/ to the URL — use regex to match flexibly
    await expect(page).toHaveURL(/todomvc/);
  });

  test('02 - toHaveTitle', async ({ page }) => {
    await page.goto(TODO_URL);
    await expect(page).toHaveTitle(/TodoMVC/i);
  });
});

test.describe('Locator Assertions', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(TODO_URL);
  });

  // ─── Visibility ────────────────────────────────────────────────────────────
  test('03 - toBeVisible / toBeHidden', async ({ page }) => {
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.non-existent-element')).toBeHidden();
  });

  test('04 - toBeAttached vs toBeVisible', async ({ page }) => {
    // toBeAttached: element exists in the DOM (may be hidden)
    // toBeVisible:  element exists AND is visible
    await expect(page.locator('h1')).toBeAttached();
    await expect(page.locator('h1')).toBeVisible();
  });

  // ─── Text ──────────────────────────────────────────────────────────────────
  test('05 - toHaveText and toContainText', async ({ page }) => {
    await expect(page.locator('h1')).toHaveText('todos');       // exact
    await expect(page.locator('h1')).toContainText('todos');    // partial
    await expect(page.locator('h1')).toHaveText(/todos/i);      // regex

    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Buy coffee');
    await input.press('Enter');

    // toHaveText on a list — checks ALL items
    await expect(page.locator('.todo-list li label')).toHaveText(['Buy coffee']);

    // Add another item
    await input.fill('Walk the dog');
    await input.press('Enter');

    // Check both items in order
    await expect(page.locator('.todo-list li label')).toHaveText([
      'Buy coffee',
      'Walk the dog',
    ]);
  });

  test('06 - toHaveValue: check input field value', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Draft text');
    await expect(input).toHaveValue('Draft text');
    await expect(input).toHaveValue(/Draft/);
  });

  // ─── Count ─────────────────────────────────────────────────────────────────
  test('07 - toHaveCount', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('A'); await input.press('Enter');
    await input.fill('B'); await input.press('Enter');
    await input.fill('C'); await input.press('Enter');

    await expect(page.locator('.todo-list li')).toHaveCount(3);
  });

  // ─── CSS & Attributes ──────────────────────────────────────────────────────
  test('08 - toHaveClass', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Check class');
    await input.press('Enter');

    const item = page.locator('.todo-list li').first();
    await expect(item).not.toHaveClass(/completed/);

    // Complete the item
    await item.locator('.toggle').click();
    await expect(item).toHaveClass(/completed/);
  });

  test('09 - toHaveAttribute', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await expect(input).toHaveAttribute('placeholder', 'What needs to be done?');
    await expect(input).toHaveAttribute('class', /new-todo/);
  });

  test('10 - toHaveCSS: check computed style', async ({ page }) => {
    // Checks the computed CSS value (after stylesheets are applied)
    await expect(page.locator('h1')).toHaveCSS('font-size', '100px');
  });

  // ─── Interactive States ────────────────────────────────────────────────────
  test('11 - toBeEnabled / toBeDisabled', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await expect(input).toBeEnabled();
    // To test disabled: find a disabled button in your app
  });

  test('12 - toBeChecked: checkbox / radio state', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Toggle me');
    await input.press('Enter');

    const checkbox = page.locator('.todo-list li .toggle').first();
    await expect(checkbox).not.toBeChecked();
    await checkbox.click();
    await expect(checkbox).toBeChecked();
  });

  test('13 - toBeFocused: keyboard focus', async ({ page }) => {
    // Click an element, then check it has focus
    const input = page.getByPlaceholder('What needs to be done?');
    await input.click();
    await expect(input).toBeFocused();
  });

  test('14 - toBeEmpty: empty input or element', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await expect(input).toBeEmpty(); // input has no value
    await input.fill('Something');
    await expect(input).not.toBeEmpty();
  });

  test('15 - toBeInViewport: visible in the viewport', async ({ page }) => {
    await expect(page.locator('h1')).toBeInViewport();
  });
});

// ─── Soft Assertions ──────────────────────────────────────────────────────────
//
// A soft assertion failure is recorded but the test continues running.
// All soft failures are reported together at the end. Great for form
// validation tests where you want to check every field.

test('16 - soft assertions: collect all failures', async ({ page }) => {
  await page.goto(TODO_URL);

  // These won't stop the test on failure
  await expect.soft(page).toHaveTitle(/TodoMVC/i);
  await expect.soft(page.locator('h1')).toHaveText('todos');
  await expect.soft(page.locator('h1')).toBeVisible();

  // The test still fails at the end if any soft assertion failed.
  // Use this pattern for checking multiple fields on a form or dashboard.
});

// ─── Custom Assertion Messages ────────────────────────────────────────────────
//
// Add a message parameter to any expect call. It appears in the error output
// and makes failures much easier to understand.

test('17 - custom assertion messages', async ({ page }) => {
  await page.goto(TODO_URL);

  await expect(page, 'Page should load the TodoMVC app').toHaveTitle(/TodoMVC/i);

  await expect(
    page.locator('h1'),
    'The app heading should say "todos"'
  ).toHaveText('todos');
});

// ─── Negating Assertions ───────────────────────────────────────────────────────

test('18 - negate any assertion with .not', async ({ page }) => {
  await page.goto(TODO_URL);
  await expect(page.locator('.todo-list li')).not.toBeVisible(); // no items yet
  await expect(page.locator('h1')).not.toHaveText('not-the-right-title');
});

// ─── Polling / Manual Waiting ─────────────────────────────────────────────────
//
// Sometimes you need to wait for custom conditions beyond DOM state.

test('19 - expect.poll: retry custom code until it passes', async ({ page }) => {
  await page.goto(TODO_URL);

  // poll retries an arbitrary function until it returns a truthy value
  await expect.poll(async () => {
    const count = await page.locator('.todo-list li').count();
    return count;
  }, {
    message: 'Expected 0 items in empty todo list',
    timeout: 5_000,
  }).toBe(0);
});

test('20 - page.waitForSelector and page.waitForFunction', async ({ page }) => {
  await page.goto(TODO_URL);

  // waitForSelector waits until the element appears in the DOM
  await page.waitForSelector('h1');

  // waitForFunction runs JS in the page until it returns truthy
  await page.waitForFunction(() => document.querySelector('h1') !== null);

  // waitForURL after a navigation
  // await page.waitForURL('**/dashboard');

  // waitForLoadState ensures the page reached a certain load state
  await page.waitForLoadState('domcontentloaded');
  await page.waitForLoadState('networkidle');
});
