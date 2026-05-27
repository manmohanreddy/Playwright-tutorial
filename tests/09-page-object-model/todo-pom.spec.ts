/**
 * MODULE 09 — Page Object Model in Action
 *
 * Compare these tests to the raw locator approach in earlier modules.
 * The tests read like plain English and are easy to update when the UI changes.
 */

import { test, expect } from '@playwright/test';
import { TodoPage } from './pages/TodoPage';
import { LoginPage } from './pages/LoginPage';

// ─── Using TodoPage POM ───────────────────────────────────────────────────────

test.describe('TodoMVC — Page Object Model', () => {
  let todoPage: TodoPage;

  test.beforeEach(async ({ page }) => {
    todoPage = new TodoPage(page);
    await todoPage.goto();
  });

  test('01 - add a single todo', async () => {
    await todoPage.addTodo('Buy groceries');
    await todoPage.expectTodoCount(1);
    await todoPage.expectTodoVisible('Buy groceries');
  });

  test('02 - add multiple todos', async () => {
    await todoPage.addTodos(['Buy groceries', 'Walk the dog', 'Call dentist']);
    await todoPage.expectTodoCount(3);
  });

  test('03 - complete a todo', async () => {
    await todoPage.addTodo('Read a book');
    await todoPage.completeTodo('Read a book');
    await todoPage.expectTodoCompleted('Read a book');
  });

  test('04 - delete a todo', async () => {
    await todoPage.addTodos(['Keep this', 'Delete this']);
    await todoPage.deleteTodo('Delete this');

    await todoPage.expectTodoCount(1);
    await todoPage.expectTodoVisible('Keep this');
    await todoPage.expectTodoNotVisible('Delete this');
  });

  test('05 - filter todos by active/completed', async () => {
    await todoPage.addTodos(['Task A', 'Task B', 'Task C']);
    await todoPage.completeTodo('Task B');

    // Filter: Active
    await todoPage.filterByActive();
    await todoPage.expectTodoCount(2);
    await todoPage.expectTodoVisible('Task A');
    await todoPage.expectTodoNotVisible('Task B');

    // Filter: Completed
    await todoPage.filterByCompleted();
    await todoPage.expectTodoCount(1);
    await todoPage.expectTodoVisible('Task B');

    // Filter: All
    await todoPage.filterByAll();
    await todoPage.expectTodoCount(3);
  });

  test('06 - item count reflects active items', async () => {
    await todoPage.addTodos(['A', 'B', 'C']);
    await todoPage.expectCountText('3 items left');

    await todoPage.completeTodo('A');
    await todoPage.expectCountText('2 items left');

    await todoPage.completeTodo('B');
    await todoPage.expectCountText('1 item left');
  });

  test('07 - clear completed todos', async () => {
    await todoPage.addTodos(['Done', 'Pending']);
    await todoPage.completeTodo('Done');
    await todoPage.clearCompleted();

    await todoPage.expectTodoCount(1);
    await todoPage.expectTodoVisible('Pending');
    await todoPage.expectTodoNotVisible('Done');
  });

  test('08 - get all todo titles', async () => {
    const items = ['Apples', 'Bananas', 'Cherries'];
    await todoPage.addTodos(items);

    const titles = await todoPage.getTodoTitles();
    expect(titles).toEqual(items);
  });
});

// ─── LoginPage POM — Showing Fluent Interface ─────────────────────────────────

test.describe('Login Page — Page Object Model', () => {
  test('09 - valid login redirects to dashboard', async ({ page }) => {
    const loginPage = new LoginPage(page);

    // Fluent chaining
    await loginPage
      .goto()
      .then((lp) => lp.fillEmail('user@example.com'))
      .then((lp) => lp.fillPassword('password123'))
      .then((lp) => lp.submit());

    // Or: await loginPage.loginAs('user@example.com', 'password123');
    // Then check:
    // await expect(page).toHaveURL(/dashboard/);

    console.log('Login POM example — works with your real app');
  });

  test('10 - invalid credentials show error', async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.loginWithInvalidCredentials('wrong@example.com', 'wrongpassword');
    // await loginPage.expectErrorMessage('Invalid email or password');
    // await loginPage.expectToBeOnLoginPage();
    console.log('Invalid login POM example');
  });

  test('11 - empty form submission is blocked', async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    // Submit with empty fields
    await loginPage.submit();
    // await loginPage.expectSubmitDisabled();
    // await loginPage.expectToBeOnLoginPage();
    console.log('Empty form POM example');
  });
});

// ─── POM Best Practices ───────────────────────────────────────────────────────
//
// 1. One file per page or major component
// 2. Locators as private class properties — never exposed to tests
// 3. Actions return `this` or `void` — not elements
// 4. Assertions are methods on the page object — tests read like specs
// 5. Don't assert inside actions — keep them separate
// 6. Use the Page object's `page` fixture, not global state
// 7. Keep page objects thin — don't add every locator, just what tests need
// 8. Compose page objects — a CheckoutPage can use CartPage and PaymentPage
