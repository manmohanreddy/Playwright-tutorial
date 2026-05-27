/**
 * LoginPage — Page Object for a generic login form
 *
 * Demonstrates:
 *  - Fluent interface (methods return `this` for chaining)
 *  - Error message assertions encapsulated in the page object
 *  - Using environment variables for credentials
 */

import { type Page, type Locator, expect } from '@playwright/test';

export class LoginPage {
  readonly page: Page;

  private readonly emailInput: Locator;
  private readonly passwordInput: Locator;
  private readonly submitButton: Locator;
  private readonly errorMessage: Locator;
  private readonly rememberMeCheckbox: Locator;
  private readonly forgotPasswordLink: Locator;

  constructor(page: Page) {
    this.page = page;
    this.emailInput = page.getByLabel('Email');
    this.passwordInput = page.getByLabel('Password');
    this.submitButton = page.getByRole('button', { name: /log in/i });
    this.errorMessage = page.getByRole('alert');
    this.rememberMeCheckbox = page.getByLabel('Remember me');
    this.forgotPasswordLink = page.getByRole('link', { name: /forgot password/i });
  }

  // ─── Navigation ───────────────────────────────────────────────────────────

  async goto(): Promise<this> {
    await this.page.goto('/login');
    return this;
  }

  // ─── Actions (Fluent Interface) ───────────────────────────────────────────

  async fillEmail(email: string): Promise<this> {
    await this.emailInput.fill(email);
    return this;
  }

  async fillPassword(password: string): Promise<this> {
    await this.passwordInput.fill(password);
    return this;
  }

  async checkRememberMe(): Promise<this> {
    await this.rememberMeCheckbox.check();
    return this;
  }

  async submit(): Promise<this> {
    await this.submitButton.click();
    return this;
  }

  // ─── Composed Actions ─────────────────────────────────────────────────────

  /** Log in with credentials and wait for navigation to complete. */
  async loginAs(email: string, password: string): Promise<void> {
    await this.fillEmail(email);
    await this.fillPassword(password);
    await this.submit();
    await this.page.waitForURL('**/dashboard');
  }

  /** Log in with default test credentials from env vars. */
  async loginAsDefaultUser(): Promise<void> {
    await this.loginAs(
      process.env.TEST_USER_EMAIL ?? 'user@example.com',
      process.env.TEST_USER_PASSWORD ?? 'password123'
    );
  }

  /** Attempt login with invalid credentials (expect to stay on login page). */
  async loginWithInvalidCredentials(email: string, password: string): Promise<void> {
    await this.fillEmail(email);
    await this.fillPassword(password);
    await this.submit();
  }

  async clickForgotPassword(): Promise<void> {
    await this.forgotPasswordLink.click();
  }

  // ─── Assertions ───────────────────────────────────────────────────────────

  async expectErrorMessage(message: string): Promise<void> {
    await expect(this.errorMessage).toContainText(message);
  }

  async expectEmailError(message: string): Promise<void> {
    await expect(this.page.locator('[data-testid="email-error"]')).toContainText(message);
  }

  async expectPasswordError(message: string): Promise<void> {
    await expect(this.page.locator('[data-testid="password-error"]')).toContainText(message);
  }

  async expectToBeOnLoginPage(): Promise<void> {
    await expect(this.page).toHaveURL(/\/login/);
    await expect(this.submitButton).toBeVisible();
  }

  async expectSubmitDisabled(): Promise<void> {
    await expect(this.submitButton).toBeDisabled();
  }

  async expectSubmitEnabled(): Promise<void> {
    await expect(this.submitButton).toBeEnabled();
  }
}
