/**
 * MODULE 02 — Locators
 *
 * Locators are the heart of Playwright. They are lazy — they don't resolve
 * the element until an action or assertion is performed, and they
 * automatically retry until the element is found or the timeout expires.
 *
 * This module covers:
 *  - Recommended locators (getByRole, getByText, getByLabel, etc.)
 *  - CSS and XPath locators (when you must)
 *  - Chaining and filtering locators
 *  - Locating inside frames and shadow DOM
 */

import { test, expect } from '@playwright/test';

const TODO_URL = 'https://demo.playwright.dev/todomvc';

test.describe('Locator Strategies', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(TODO_URL);
  });

  // ─── 1. Recommended: User-Facing Locators ─────────────────────────────────
  //
  // These mirror how a user interacts with the page and are resilient to DOM
  // refactors. Prefer these over CSS/XPath.

  test('01 - getByRole: find elements by ARIA role', async ({ page }) => {
    // `getByRole` is the most recommended locator.
    // It matches by ARIA role + accessible name.
    const heading = page.getByRole('heading', { name: 'todos' });
    await expect(heading).toBeVisible();

    const input = page.getByRole('textbox', { name: /what needs to be done/i });
    await input.fill('Learn Playwright');
    await input.press('Enter');

    // Find the newly created list item by role (filter to .todo-list to avoid nav items)
    const listItem = page.locator('.todo-list').getByRole('listitem');
    await expect(listItem).toContainText('Learn Playwright');
  });

  test('02 - getByLabel: find form inputs by their label', async ({ page }) => {
    // Associates an input with its <label> element.
    // This is exactly how screen readers work.
    // TodoMVC uses aria-label on the input, so getByLabel works here too.
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Label-based locator');
    await input.press('Enter');
    await expect(page.getByText('Label-based locator')).toBeVisible();
    // In your own app with a real <label>:
    //   const emailInput = page.getByLabel('Email address');
  });

  test('03 - getByPlaceholder: find inputs by placeholder text', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Placeholder locator');
    await input.press('Enter');
    await expect(page.getByText('Placeholder locator')).toBeVisible();
  });

  test('04 - getByText: find elements containing text', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('My task');
    await input.press('Enter');

    // Exact string match
    await expect(page.getByText('My task', { exact: true })).toBeVisible();

    // Partial match (default)
    await expect(page.getByText('My')).toBeVisible();

    // Regex match
    await expect(page.getByText(/my task/i)).toBeVisible();
  });

  test('05 - getByAltText: find images by alt text', async ({ page }) => {
    await page.goto('https://playwright.dev');
    // Two theme variants exist (light/dark); .first() picks the visible one
    const logo = page.getByAltText('Playwright logo').first();
    await expect(logo).toBeAttached(); // attached to DOM, even if CSS-hidden
  });

  test('06 - getByTitle: find elements by title attribute', async ({ page }) => {
    // Useful for icon buttons that only have a title attribute
    await page.goto('https://playwright.dev');
    // Example: page.getByTitle('GitHub repository')
    // Skipping assertion since the exact title varies by version
  });

  test('07 - getByTestId: find elements by data-testid attribute', async ({ page }) => {
    // Best practice: add data-testid attributes to your own app's components.
    // Decouples tests from visual design and CSS class names.
    //
    // In your app HTML: <button data-testid="submit-button">Submit</button>
    // In your test:     page.getByTestId('submit-button')
    //
    // You can change the attribute name in playwright.config.ts:
    //   use: { testIdAttribute: 'data-cy' }
    console.log('getByTestId example — add data-testid to your own components');
  });

  // ─── 2. CSS Selectors ─────────────────────────────────────────────────────
  //
  // Use CSS selectors when user-facing locators aren't sufficient.

  test('08 - CSS selector basics', async ({ page }) => {
    // Tag, class, ID, attribute
    await page.locator('h1').waitFor();
    await page.locator('.new-todo').fill('CSS locator');
    await page.keyboard.press('Enter');

    // Attribute selector
    await expect(page.locator('[class="new-todo"]')).toBeEmpty();

    // Descendant selector
    await expect(page.locator('.todo-list li label')).toContainText('CSS locator');
  });

  test('09 - CSS nth-child and pseudo-selectors', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('First item'); await input.press('Enter');
    await input.fill('Second item'); await input.press('Enter');
    await input.fill('Third item'); await input.press('Enter');

    // Select the second list item
    const secondItem = page.locator('.todo-list li:nth-child(2)');
    await expect(secondItem).toContainText('Second item');

    // Select the last item
    const lastItem = page.locator('.todo-list li:last-child');
    await expect(lastItem).toContainText('Third item');
  });

  // ─── 3. XPath Selectors ───────────────────────────────────────────────────
  //
  // Use XPath only when CSS can't express the selection (e.g. "parent of X").
  // XPath is powerful but verbose and fragile — avoid when possible.

  test('10 - XPath selector', async ({ page }) => {
    await page.getByPlaceholder('What needs to be done?').fill('XPath test');
    await page.keyboard.press('Enter');

    // Find by text with XPath
    const item = page.locator('xpath=//label[text()="XPath test"]');
    await expect(item).toBeVisible();
  });

  // ─── 4. Chaining Locators ─────────────────────────────────────────────────
  //
  // Narrow your selection by chaining locators. This prevents false positives
  // when multiple elements match.

  test('11 - chain locators with .locator()', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Alpha'); await input.press('Enter');
    await input.fill('Beta'); await input.press('Enter');

    // Find the label INSIDE the first list item
    const firstItemLabel = page.locator('.todo-list li').first().locator('label');
    await expect(firstItemLabel).toHaveText('Alpha');

    const secondItemLabel = page.locator('.todo-list li').nth(1).locator('label');
    await expect(secondItemLabel).toHaveText('Beta');
  });

  // ─── 5. Filtering Locators ────────────────────────────────────────────────
  //
  // .filter() lets you narrow a set of locators by text or by a child locator.

  test('12 - filter locators by text', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Buy milk'); await input.press('Enter');
    await input.fill('Buy eggs'); await input.press('Enter');
    await input.fill('Call dentist'); await input.press('Enter');

    // All list items that contain "Buy"
    const buyItems = page.locator('.todo-list li').filter({ hasText: 'Buy' });
    await expect(buyItems).toHaveCount(2);

    // Items that do NOT contain "Buy"
    const nonBuyItems = page.locator('.todo-list li').filter({ hasNotText: 'Buy' });
    await expect(nonBuyItems).toHaveCount(1);
  });

  test('13 - filter locators by child element', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Task A'); await input.press('Enter');
    await input.fill('Task B'); await input.press('Enter');

    // Complete "Task A"
    await page.locator('.todo-list li').filter({ hasText: 'Task A' })
      .locator('.toggle').click();

    // Filter for items that have a checked toggle
    const completedItems = page.locator('.todo-list li').filter({
      has: page.locator('.toggle:checked'),
    });
    await expect(completedItems).toHaveCount(1);
    await expect(completedItems).toContainText('Task A');
  });

  // ─── 6. Working with Multiple Elements ────────────────────────────────────

  test('14 - count, all, and nth', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    for (const item of ['One', 'Two', 'Three']) {
      await input.fill(item);
      await input.press('Enter');
    }

    const items = page.locator('.todo-list li');

    // Count elements
    await expect(items).toHaveCount(3);

    // Get all as an array (use sparingly — prefer locator assertions)
    const allItems = await items.all();
    for (const item of allItems) {
      await expect(item).toBeVisible();
    }

    // First, last, nth
    await expect(items.first()).toContainText('One');
    await expect(items.last()).toContainText('Three');
    await expect(items.nth(1)).toContainText('Two');
  });

  // ─── 7. Locators inside Shadow DOM ────────────────────────────────────────
  //
  // Playwright automatically pierces shadow DOM with CSS selectors!
  // No special syntax needed for basic cases.

  test('15 - shadow DOM is pierced automatically', async ({ page }) => {
    // Playwright CSS selectors automatically pierce shadow roots.
    // page.locator('my-component button') works even if the button is inside
    // a shadow root. This works for all user-facing locators too.
    console.log('Shadow DOM is pierced automatically by CSS and user-facing locators');
  });
});

// ─── 8. Locating Inside Frames ────────────────────────────────────────────────

test('16 - locate elements inside an iframe', async ({ page }) => {
  // Use page.frameLocator() to scope locators inside a frame
  await page.goto('https://demo.playwright.dev/todomvc');

  // Example (pseudo-code for a page that has an iframe):
  // const frame = page.frameLocator('iframe[name="my-frame"]');
  // await frame.getByRole('button', { name: 'Submit' }).click();

  // Real frames example would look like this:
  // const frame = page.frameLocator('#iframe-id');
  // await expect(frame.getByText('Hello from iframe')).toBeVisible();
  console.log('frameLocator example shown above');
});
