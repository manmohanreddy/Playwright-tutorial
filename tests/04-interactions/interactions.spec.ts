/**
 * MODULE 04 — Page Interactions
 *
 * This module covers all the ways you interact with a page:
 *  - Mouse: click, double-click, right-click, hover, drag-and-drop
 *  - Keyboard: press, type, shortcuts
 *  - Forms: fill, check, select, upload files
 *  - Navigation: goto, back, forward, reload
 *  - Dialogs: alert, confirm, prompt
 *  - New tabs / popups
 *  - Clipboard
 */

import { test, expect } from '@playwright/test';

const TODO_URL = 'https://demo.playwright.dev/todomvc';

// ─── Mouse Interactions ───────────────────────────────────────────────────────

test.describe('Mouse Interactions', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(TODO_URL);
  });

  test('01 - click, dblclick, rightClick', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Click tests');
    await input.press('Enter');

    // Single click
    await page.locator('.todo-list li .toggle').click();
    await expect(page.locator('.todo-list li')).toHaveClass(/completed/);

    // Double-click to edit (enters edit mode in TodoMVC)
    await page.locator('.todo-list li label').dblclick();
    await expect(page.locator('.todo-list li .edit')).toBeVisible();
    await page.keyboard.press('Escape'); // exit edit mode

    // Right-click (opens browser context menu — usually used for custom menus)
    await page.locator('.todo-list li label').click({ button: 'right' });
  });

  test('02 - click with modifiers', async ({ page }) => {
    // Shift+Click, Ctrl+Click, Alt+Click
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Modifier click');
    await input.press('Enter');

    // Ctrl+Click (e.g. open link in new tab)
    await page.locator('.todo-list li label').click({ modifiers: ['Control'] });
  });

  test('03 - hover', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Hover to show delete');
    await input.press('Enter');

    // Hover over an item to reveal the delete button
    const listItem = page.locator('.todo-list li').first();
    await listItem.hover();

    // The destroy button becomes visible on hover
    const deleteBtn = listItem.locator('.destroy');
    await expect(deleteBtn).toBeVisible();
    await deleteBtn.click();

    await expect(page.locator('.todo-list li')).toHaveCount(0);
  });

  test('04 - click at specific coordinates', async ({ page }) => {
    // Use {position} when the element has internal regions
    await page.locator('h1').click({ position: { x: 10, y: 5 } });
  });

  test('05 - drag and drop with dragTo', async ({ page }) => {
    // dragTo is the high-level API — works for most cases
    await page.goto('https://demo.playwright.dev/todomvc');

    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Drag source');
    await input.press('Enter');
    await input.fill('Drop target');
    await input.press('Enter');

    const source = page.locator('.todo-list li').first();
    const target = page.locator('.todo-list li').last();

    // dragTo moves source to target
    // Note: TodoMVC doesn't support drag-and-drop, this shows the API syntax
    // await source.dragTo(target);
    console.log('dragTo API: source.dragTo(target)');
  });

  test('06 - manual drag with mouse API', async ({ page }) => {
    // For complex drag scenarios use the low-level mouse API
    const source = page.locator('.new-todo');
    const box = await source.boundingBox();
    if (!box) return;

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 100, box.y + box.height / 2);
    await page.mouse.up();
  });
});

// ─── Keyboard Interactions ────────────────────────────────────────────────────

test.describe('Keyboard Interactions', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(TODO_URL);
  });

  test('07 - press: single key or shortcut', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Keyboard test');

    // Press a single key
    await input.press('Enter');

    // Keyboard shortcuts (Ctrl+A, Shift+Tab, etc.)
    await input.fill('Select all');
    await input.press('Control+a');  // or 'Meta+a' on macOS
    await input.press('Delete');

    // Function keys
    // await page.keyboard.press('F5'); // refresh
  });

  test('08 - type with delay (simulates real user typing)', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');

    // type() is deprecated — use fill() or pressSequentially()
    // pressSequentially fires keydown/keypress/keyup for each character
    await input.pressSequentially('Typed one char at a time', { delay: 50 });
    await input.press('Enter');

    await expect(page.getByText('Typed one char at a time')).toBeVisible();
  });

  test('09 - page.keyboard for global shortcuts', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.click(); // focus the input

    // page.keyboard sends events to whatever has focus
    await page.keyboard.type('Using page.keyboard');
    await page.keyboard.press('Enter');

    await expect(page.getByText('Using page.keyboard')).toBeVisible();
  });

  test('10 - Tab navigation', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.click();
    await page.keyboard.press('Tab');   // move to next focusable element
    await page.keyboard.press('Shift+Tab'); // move back
  });
});

// ─── Forms ────────────────────────────────────────────────────────────────────

test.describe('Form Interactions', () => {
  test('11 - fill vs pressSequentially', async ({ page }) => {
    await page.goto(TODO_URL);
    const input = page.getByPlaceholder('What needs to be done?');

    // fill() clears and sets the value instantly — best for most cases
    await input.fill('Instant fill');

    // pressSequentially() fires real keyboard events — use when your app
    // has autocomplete, input masking, or event-based validation
    await input.clear();
    await input.pressSequentially('Character by character');

    await expect(input).toHaveValue('Character by character');
  });

  test('12 - select dropdown option', async ({ page }) => {
    // selectOption works with <select> elements
    // await page.getByLabel('Country').selectOption('Canada');
    // await page.getByLabel('Country').selectOption({ label: 'Canada' });
    // await page.getByLabel('Country').selectOption({ index: 2 });
    // Multi-select:
    // await page.getByLabel('Tags').selectOption(['News', 'Sports']);
    console.log('selectOption examples shown above');
  });

  test('13 - checkbox and radio buttons', async ({ page }) => {
    await page.goto(TODO_URL);
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Checkbox demo');
    await input.press('Enter');

    const checkbox = page.locator('.todo-list li .toggle').first();

    // check() / uncheck() are idempotent — they check the current state first
    await checkbox.check();
    await expect(checkbox).toBeChecked();

    await checkbox.uncheck();
    await expect(checkbox).not.toBeChecked();

    // setChecked() is even more explicit
    await checkbox.setChecked(true);
    await expect(checkbox).toBeChecked();
  });

  test('14 - file upload', async ({ page }) => {
    // For <input type="file"> elements
    // await page.getByLabel('Upload file').setInputFiles('/path/to/file.pdf');

    // Multiple files
    // await page.getByLabel('Upload files').setInputFiles([
    //   '/path/to/file1.jpg',
    //   '/path/to/file2.jpg',
    // ]);

    // Clear file input
    // await page.getByLabel('Upload file').setInputFiles([]);

    // Upload from buffer (no file on disk needed)
    // await page.getByLabel('Upload file').setInputFiles({
    //   name: 'test.txt',
    //   mimeType: 'text/plain',
    //   buffer: Buffer.from('file content'),
    // });
    console.log('setInputFiles examples shown above');
  });
});

// ─── Navigation ───────────────────────────────────────────────────────────────

test.describe('Navigation', () => {
  test('15 - goto, back, forward, reload', async ({ page }) => {
    await page.goto('https://playwright.dev');
    await page.goto('https://playwright.dev/docs/intro');

    await page.goBack();
    await expect(page).toHaveURL('https://playwright.dev/');

    await page.goForward();
    await expect(page).toHaveURL(/docs\/intro/);

    await page.reload();
    await expect(page).toHaveURL(/docs\/intro/);
  });

  test('16 - waitForNavigation with click', async ({ page }) => {
    await page.goto('https://playwright.dev');

    // Wait for navigation triggered by a click
    await Promise.all([
      page.waitForURL(/docs/),
      page.getByRole('link', { name: 'Docs' }).first().click(),
    ]);

    await expect(page).toHaveURL(/docs/);
  });

  test('17 - waitForURL with glob/regex', async ({ page }) => {
    await page.goto('https://playwright.dev');
    await page.getByRole('link', { name: 'Docs' }).first().click();

    // Wait for URL to match
    await page.waitForURL('**/docs/**');
    await expect(page).toHaveURL(/docs/);
  });
});

// ─── Dialogs (alert / confirm / prompt) ──────────────────────────────────────

test.describe('Browser Dialogs', () => {
  test('18 - handle alert dialog', async ({ page }) => {
    await page.goto(TODO_URL);

    // Set up dialog handler BEFORE the action that triggers it
    page.on('dialog', async (dialog) => {
      console.log(`Dialog type: ${dialog.type()}`);
      console.log(`Dialog message: ${dialog.message()}`);
      await dialog.accept(); // or dialog.dismiss()
    });

    // Trigger an alert (evaluate runs JS in the page)
    await page.evaluate(() => alert('Hello from alert!'));
  });

  test('19 - handle confirm dialog', async ({ page }) => {
    await page.goto(TODO_URL);

    page.on('dialog', async (dialog) => {
      if (dialog.type() === 'confirm') {
        await dialog.accept(); // clicks "OK"
        // await dialog.dismiss(); // clicks "Cancel"
      }
    });

    const result = await page.evaluate(() => confirm('Are you sure?'));
    expect(result).toBe(true);
  });

  test('20 - handle prompt dialog', async ({ page }) => {
    await page.goto(TODO_URL);

    page.on('dialog', async (dialog) => {
      if (dialog.type() === 'prompt') {
        await dialog.accept('My answer'); // type into the prompt
      }
    });

    const result = await page.evaluate(() => prompt('Enter something:'));
    expect(result).toBe('My answer');
  });
});

// ─── New Tabs and Popups ──────────────────────────────────────────────────────

test('21 - handle new tab opened by clicking a link', async ({ page, context }) => {
  await page.goto('https://playwright.dev');

  // Wait for the new page that a click will open
  const [newPage] = await Promise.all([
    context.waitForEvent('page'),
    // Click a link that opens in a new tab (target="_blank")
    page.getByRole('link', { name: 'GitHub' }).click(),
  ]);

  await newPage.waitForLoadState();
  console.log('New tab URL:', newPage.url());
  await expect(newPage).toHaveURL(/github/);
});

// ─── Clipboard ────────────────────────────────────────────────────────────────

test('22 - read and write clipboard', async ({ page, context }) => {
  // Grant clipboard permissions
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(TODO_URL);

  // Write to clipboard via JS
  await page.evaluate(() =>
    navigator.clipboard.writeText('Clipboard content')
  );

  // Read from clipboard
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toBe('Clipboard content');
});
