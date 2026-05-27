/**
 * TodoPage — Page Object Model for the TodoMVC app
 *
 * A Page Object encapsulates the locators and actions for a page.
 * Tests call readable methods instead of raw locators, making tests
 * shorter, more readable, and easier to maintain.
 *
 * When the UI changes, you update the locator here — not in every test.
 */

import { type Page, type Locator, expect } from '@playwright/test';

export class TodoPage {
  readonly page: Page;

  // ─── Locators ─────────────────────────────────────────────────────────────
  private readonly newTodoInput: Locator;
  private readonly todoItems: Locator;
  private readonly todoCount: Locator;
  private readonly clearCompletedButton: Locator;
  private readonly filterAll: Locator;
  private readonly filterActive: Locator;
  private readonly filterCompleted: Locator;
  private readonly toggleAll: Locator;

  constructor(page: Page) {
    this.page = page;
    this.newTodoInput = page.getByPlaceholder('What needs to be done?');
    this.todoItems = page.locator('.todo-list li');
    this.todoCount = page.locator('.todo-count');
    this.clearCompletedButton = page.getByRole('button', { name: 'Clear completed' });
    this.filterAll = page.getByRole('link', { name: 'All' });
    this.filterActive = page.getByRole('link', { name: 'Active' });
    this.filterCompleted = page.getByRole('link', { name: 'Completed' });
    this.toggleAll = page.locator('#toggle-all');
  }

  // ─── Navigation ───────────────────────────────────────────────────────────

  async goto(): Promise<void> {
    await this.page.goto('https://demo.playwright.dev/todomvc');
  }

  // ─── Actions ──────────────────────────────────────────────────────────────

  async addTodo(title: string): Promise<void> {
    await this.newTodoInput.fill(title);
    await this.newTodoInput.press('Enter');
  }

  async addTodos(titles: string[]): Promise<void> {
    for (const title of titles) {
      await this.addTodo(title);
    }
  }

  async completeTodo(title: string): Promise<void> {
    await this.todoItems
      .filter({ hasText: title })
      .locator('.toggle')
      .check();
  }

  async deleteTodo(title: string): Promise<void> {
    const item = this.todoItems.filter({ hasText: title });
    await item.hover();
    await item.locator('.destroy').click();
  }

  async editTodo(title: string, newTitle: string): Promise<void> {
    await this.todoItems.filter({ hasText: title }).locator('label').dblclick();
    const editInput = this.todoItems.filter({ hasText: title }).locator('.edit');
    await editInput.clear();
    await editInput.fill(newTitle);
    await editInput.press('Enter');
  }

  async toggleAll(): Promise<void> {
    await this.toggleAll.check();
  }

  async clearCompleted(): Promise<void> {
    await this.clearCompletedButton.click();
  }

  async filterByAll(): Promise<void> {
    await this.filterAll.click();
  }

  async filterByActive(): Promise<void> {
    await this.filterActive.click();
  }

  async filterByCompleted(): Promise<void> {
    await this.filterCompleted.click();
  }

  // ─── Assertions ───────────────────────────────────────────────────────────

  async expectTodoCount(count: number): Promise<void> {
    await expect(this.todoItems).toHaveCount(count);
  }

  async expectTodoVisible(title: string): Promise<void> {
    await expect(this.todoItems.filter({ hasText: title })).toBeVisible();
  }

  async expectTodoNotVisible(title: string): Promise<void> {
    await expect(this.todoItems.filter({ hasText: title })).not.toBeVisible();
  }

  async expectTodoCompleted(title: string): Promise<void> {
    await expect(
      this.todoItems.filter({ hasText: title })
    ).toHaveClass(/completed/);
  }

  async expectTodoActive(title: string): Promise<void> {
    await expect(
      this.todoItems.filter({ hasText: title })
    ).not.toHaveClass(/completed/);
  }

  async expectCountText(text: string): Promise<void> {
    await expect(this.todoCount).toContainText(text);
  }

  // ─── Getters (for tests that need raw values) ─────────────────────────────

  async getTodoTitles(): Promise<string[]> {
    return this.todoItems.locator('label').allTextContents();
  }

  async getActiveCount(): Promise<number> {
    return this.todoItems.filter({ hasNot: this.page.locator('.toggle:checked') }).count();
  }
}
