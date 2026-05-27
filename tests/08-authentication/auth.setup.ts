/**
 * MODULE 08 — Authentication Setup
 *
 * This file is a "setup project" that logs in ONCE and saves the session
 * to a file. All tests in the `authenticated` project then reuse this
 * saved state — no login UI is needed for each test.
 *
 * How it works:
 *  1. The `setup` project runs first (defined in playwright.config.ts)
 *  2. It performs login and saves storageState to playwright/.auth/user.json
 *  3. The `authenticated` project depends on `setup` and loads that file
 *     via: use: { storageState: 'playwright/.auth/user.json' }
 *
 * Enable the setup/authenticated projects in playwright.config.ts by
 * uncommenting the relevant project blocks.
 */

import { test as setup, expect } from '@playwright/test';
import path from 'path';

// Location where we'll save the auth state
const AUTH_FILE = path.join(__dirname, '../../playwright/.auth/user.json');

setup('authenticate', async ({ page }) => {
  // ─── Replace this with your real login flow ─────────────────────────────

  // Example: form-based login
  await page.goto('https://your-app.com/login');

  await page.getByLabel('Email').fill(process.env.TEST_USER_EMAIL ?? 'test@example.com');
  await page.getByLabel('Password').fill(process.env.TEST_USER_PASSWORD ?? 'password123');
  await page.getByRole('button', { name: 'Log in' }).click();

  // Wait for successful navigation after login
  await page.waitForURL('**/dashboard');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

  // ─── Save the authenticated session ─────────────────────────────────────
  //
  // storageState captures:
  //  - Cookies (session cookies, JWT tokens in cookies)
  //  - localStorage (JWT tokens, user preferences)
  //  - sessionStorage
  await page.context().storageState({ path: AUTH_FILE });

  // ─── Alternative: Set headers for API-token auth ─────────────────────
  //
  // If your app uses a Bearer token, you can set it as a default header:
  // const context = await browser.newContext({
  //   extraHTTPHeaders: { Authorization: `Bearer ${token}` },
  // });
});

// ─── Tips ─────────────────────────────────────────────────────────────────────
//
// 1. Use different auth files for different roles:
//      playwright/.auth/admin.json
//      playwright/.auth/editor.json
//      playwright/.auth/viewer.json
//
// 2. Store credentials in environment variables, never hardcoded:
//      process.env.TEST_USER_EMAIL
//      process.env.TEST_USER_PASSWORD
//
// 3. Use a .env file with dotenv for local development:
//      npm install --save-dev dotenv
//      require('dotenv').config()
//
// 4. In CI, set env vars as secrets in GitHub Actions / GitLab CI / etc.
