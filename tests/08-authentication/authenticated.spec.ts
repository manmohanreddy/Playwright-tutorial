/**
 * MODULE 08 — Using Saved Authentication
 *
 * These tests run inside the `authenticated` project which loads the
 * saved session from playwright/.auth/user.json.
 *
 * Each test gets a browser context that is already logged in.
 * No login UI code is needed here.
 *
 * This module also shows:
 *  - Inline login (when you can't use setup projects)
 *  - API-based login (fastest approach)
 *  - Multi-user testing (admin vs regular user)
 *  - Clearing auth state mid-test
 */

import { test, expect, request } from '@playwright/test';

// ─── 1. Tests that use the pre-loaded session ─────────────────────────────────
//
// When running under the `authenticated` project, storageState is automatically
// loaded. The `page` fixture starts with the user already logged in.

test('01 - access protected page without logging in', async ({ page }) => {
  // In the `authenticated` project this goes straight to the dashboard
  // because the session is pre-loaded.
  await page.goto('https://your-app.com/dashboard');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
});

test('02 - verify user info is displayed', async ({ page }) => {
  await page.goto('https://your-app.com/profile');
  await expect(page.getByText('test@example.com')).toBeVisible();
});

// ─── 2. Inline Login (without setup project) ─────────────────────────────────
//
// Sometimes you want to handle auth inside the test itself —
// useful for role-switching or when you can't use a setup project.

test('03 - inline login using the UI', async ({ page }) => {
  await page.goto('https://your-app.com/login');
  await page.getByLabel('Email').fill(process.env.TEST_USER_EMAIL ?? 'test@example.com');
  await page.getByLabel('Password').fill(process.env.TEST_USER_PASSWORD ?? 'password123');
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL('**/dashboard');

  // Now use the authenticated state
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
});

// ─── 3. API-Based Login (fastest approach) ────────────────────────────────────
//
// POST credentials to the login API, get a token, then inject it
// into the browser context. Much faster than UI login.

test('04 - login via API then use browser', async ({ page }) => {
  // Call the login API directly
  const apiContext = await request.newContext();
  const loginResponse = await apiContext.post('https://your-app.com/api/login', {
    data: {
      email: process.env.TEST_USER_EMAIL ?? 'test@example.com',
      password: process.env.TEST_USER_PASSWORD ?? 'password123',
    },
  });

  expect(loginResponse.ok()).toBe(true);
  const { token } = await loginResponse.json();

  // Store the token in localStorage so the browser uses it
  await page.goto('https://your-app.com');
  await page.evaluate((t) => {
    localStorage.setItem('auth_token', t);
  }, token);

  // Now navigate to the protected page
  await page.goto('https://your-app.com/dashboard');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

  await apiContext.dispose();
});

// ─── 4. Multi-User Testing (admin vs regular user) ────────────────────────────
//
// Use separate browser contexts (and separate auth files) for different roles.
// This lets you test interactions between users in a single test.

test('05 - two users interacting simultaneously', async ({ browser }) => {
  // Load admin context
  const adminContext = await browser.newContext({
    storageState: 'playwright/.auth/admin.json', // saved admin session
  });
  const adminPage = await adminContext.newPage();

  // Load regular user context
  const userContext = await browser.newContext({
    storageState: 'playwright/.auth/user.json', // saved user session
  });
  const userPage = await userContext.newPage();

  // Admin creates a post
  await adminPage.goto('https://your-app.com/admin/posts/new');
  await adminPage.getByLabel('Title').fill('Admin announcement');
  await adminPage.getByRole('button', { name: 'Publish' }).click();

  // User sees the post
  await userPage.goto('https://your-app.com/posts');
  await expect(userPage.getByText('Admin announcement')).toBeVisible();

  await adminContext.close();
  await userContext.close();
});

// ─── 5. Saving and Loading Auth State Manually ────────────────────────────────

test('06 - save auth state mid-test', async ({ page, context }) => {
  // Log in via UI
  await page.goto('https://your-app.com/login');
  await page.getByLabel('Email').fill('user@example.com');
  await page.getByLabel('Password').fill('secret');
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL('**/dashboard');

  // Save the current browser context's storage state
  const state = await context.storageState();
  console.log('Cookies count:', state.cookies.length);
  console.log('Origins with storage:', state.origins.length);

  // You can also save to a file:
  // await context.storageState({ path: 'playwright/.auth/saved.json' });
});

// ─── 6. Testing Logout ────────────────────────────────────────────────────────

test('07 - verify logout clears session', async ({ page }) => {
  // Start logged in (via storageState or inline login)
  await page.goto('https://your-app.com/login');
  await page.getByLabel('Email').fill('user@example.com');
  await page.getByLabel('Password').fill('secret');
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL('**/dashboard');

  // Perform logout
  await page.getByRole('button', { name: 'Log out' }).click();
  await page.waitForURL('**/login');

  // Verify protected route redirects to login
  await page.goto('https://your-app.com/dashboard');
  await expect(page).toHaveURL(/\/login/);
});

// ─── 7. Cookie-Based Auth: Setting Cookies Directly ──────────────────────────

test('08 - set cookies directly to skip login', async ({ page, context }) => {
  // If auth is purely cookie-based, inject cookies without any UI interaction
  await context.addCookies([
    {
      name: 'session_id',
      value: 'abc123-valid-session-token',
      domain: 'your-app.com',
      path: '/',
      httpOnly: true,
      secure: true,
    },
  ]);

  // Navigate directly to protected content
  await page.goto('https://your-app.com/dashboard');
  // The cookie is sent automatically with the request
  console.log('Cookies set directly — no login UI needed');
});
