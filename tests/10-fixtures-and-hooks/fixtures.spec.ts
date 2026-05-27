/**
 * MODULE 10 — Fixtures and Hooks
 *
 * Fixtures are Playwright's dependency injection system.
 * They let you share setup/teardown logic across tests without
 * copy-pasting beforeEach/afterEach blocks.
 *
 * Built-in fixtures: page, browser, context, request, playwright, browserName
 *
 * This module covers:
 *  - beforeAll / afterAll (once per describe block)
 *  - beforeEach / afterEach (per test)
 *  - Custom fixtures with test.extend()
 *  - Worker-scoped fixtures (shared across tests in a worker)
 *  - Fixture composition
 *  - Auto-use fixtures (run without being declared in test params)
 */

import { test as base, expect, type Page } from '@playwright/test';
import { TodoPage } from '../09-page-object-model/pages/TodoPage';

// ─── Custom Fixtures Definition ───────────────────────────────────────────────
// Define FIRST so `test` is available for all describe blocks below.

type Fixtures = {
  todoPage: TodoPage;
  authenticatedPage: Page;
  testData: { userId: string; todoItems: string[] };
};

// `test` is the extended version with our custom fixtures
const test = base.extend<Fixtures>({

  // ─── todoPage fixture ──────────────────────────────────────────────────────
  todoPage: async ({ page }, use) => {
    const todoPage = new TodoPage(page);
    await todoPage.goto();
    await use(todoPage);
    // Code after `use` is teardown — runs after the test completes
    console.log('todoPage fixture teardown');
  },

  // ─── authenticatedPage fixture ─────────────────────────────────────────────
  authenticatedPage: async ({ page }, use) => {
    await page.goto('https://demo.playwright.dev/todomvc');
    await page.evaluate(() => {
      localStorage.setItem('auth_token', 'fake-jwt-token-for-testing');
      localStorage.setItem('user_id', 'usr_123');
    });
    await use(page);
  },

  // ─── testData fixture ──────────────────────────────────────────────────────
  testData: async ({}, use) => {
    const data = {
      userId: `user_${Date.now()}`,
      todoItems: ['Buy groceries', 'Walk the dog', 'Write tests'],
    };
    console.log('testData: creating test data', data.userId);
    await use(data);
    console.log('testData: cleaning up test data', data.userId);
  },
});

// ─── 1. Built-in Hooks ────────────────────────────────────────────────────────

// Use base.describe here since these tests use built-in fixtures only
base.describe('Built-in hooks', () => {
  // beforeAll runs ONCE before the entire describe block
  base.beforeAll(async () => {
    console.log('beforeAll: runs once before any test in this describe');
  });

  base.afterAll(async () => {
    console.log('afterAll: runs once after all tests in this describe');
  });

  base.beforeEach(async ({ page }) => {
    await page.goto('https://demo.playwright.dev/todomvc');
  });

  base.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status === 'failed') {
      const screenshot = await page.screenshot();
      await testInfo.attach('failure-screenshot', {
        body: screenshot,
        contentType: 'image/png',
      });
    }
    console.log(`afterEach: "${testInfo.title}" → ${testInfo.status}`);
  });

  base('01 - hooks fire in order: beforeAll → beforeEach → test → afterEach → afterAll', async ({ page }) => {
    await expect(page.locator('h1')).toHaveText('todos');
  });

  base('02 - each test gets a fresh page (beforeEach re-runs)', async ({ page }) => {
    await expect(page.locator('.todo-list li')).toHaveCount(0);
  });
});

// ─── 2. Using Custom Fixtures ─────────────────────────────────────────────────

test('03 - use todoPage fixture', async ({ todoPage }) => {
  await todoPage.addTodo('Fixture-provided todo');
  await todoPage.expectTodoCount(1);
});

test('04 - use multiple fixtures together', async ({ todoPage, testData }) => {
  for (const item of testData.todoItems) {
    await todoPage.addTodo(item);
  }
  await todoPage.expectTodoCount(testData.todoItems.length);
});

test('05 - use authenticatedPage fixture', async ({ authenticatedPage }) => {
  const token = await authenticatedPage.evaluate(() =>
    localStorage.getItem('auth_token')
  );
  expect(token).toBe('fake-jwt-token-for-testing');
});

// ─── 3. Worker-Scoped Fixtures ────────────────────────────────────────────────
//
// A worker-scoped fixture is created ONCE per worker process and shared
// across all tests in that worker. Great for expensive setup like:
//  - Starting a test server
//  - Database connections
//  - Creating a browser-level auth session

type WorkerFixtures = {
  workerStorageState: string;
};

const workerTest = base.extend<{}, WorkerFixtures>({
  workerStorageState: [async ({}, use) => {
    console.log('Worker fixture: runs ONCE per worker');
    const storageState = '{"cookies":[],"origins":[]}';
    await use(storageState);
    console.log('Worker fixture: cleanup');
  }, { scope: 'worker' }],
});

workerTest('06 - worker-scoped fixture is shared across tests', async ({ workerStorageState }) => {
  const state = JSON.parse(workerStorageState);
  expect(state).toHaveProperty('cookies');
});

// ─── 4. Auto-use Fixtures ─────────────────────────────────────────────────────
//
// { auto: true } makes a fixture run for EVERY test automatically —
// no need to declare it in test params.
// Perfect for: logging, performance monitoring, error tracking.

const autoTest = base.extend<{ autoScreenshot: void }>({
  autoScreenshot: [async ({ page }, use, testInfo) => {
    console.log(`AUTO: starting test "${testInfo.title}"`);
    await use();
    if (testInfo.status === 'failed') {
      const screenshot = await page.screenshot();
      await testInfo.attach('auto-failure-screenshot', {
        body: screenshot,
        contentType: 'image/png',
      });
    }
  }, { auto: true }],
});

autoTest('07 - auto fixture fires without being declared in params', async ({ page }) => {
  await page.goto('https://demo.playwright.dev/todomvc');
  await expect(page.locator('h1')).toHaveText('todos');
});

// ─── 5. testInfo — Rich Test Metadata ────────────────────────────────────────

base('08 - testInfo metadata and attachments', async ({ page }, testInfo) => {
  await page.goto('https://demo.playwright.dev/todomvc');

  console.log('Test title:', testInfo.title);
  console.log('Test file:', testInfo.file);
  console.log('Test timeout:', testInfo.timeout);
  console.log('Retry number:', testInfo.retry);
  console.log('Worker index:', testInfo.workerIndex);
  console.log('Project:', testInfo.project.name);

  // Attach custom data (appears in HTML report)
  await testInfo.attach('page-html', {
    body: await page.content(),
    contentType: 'text/html',
  });

  // Add annotations (visible in HTML report)
  testInfo.annotations.push({
    type: 'feature',
    description: 'Todo App — empty state',
  });
});

// ─── 6. Merging Fixtures from Multiple Files ──────────────────────────────────
//
// In large projects, define fixtures in a separate file and export `test`:
//
// // tests/fixtures/index.ts
// import { test as base } from '@playwright/test';
// import { TodoPage } from '../pages/TodoPage';
//
// export const test = base.extend<{ todoPage: TodoPage }>({
//   todoPage: async ({ page }, use) => {
//     const t = new TodoPage(page);
//     await t.goto();
//     await use(t);
//   },
// });
// export { expect } from '@playwright/test';
//
// // In your spec files:
// import { test, expect } from '../fixtures';
// (No more import from @playwright/test!)
