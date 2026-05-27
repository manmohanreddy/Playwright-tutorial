/**
 * MODULE 07 — Network Interception & Mocking
 *
 * Playwright lets you intercept, modify, abort, or mock any HTTP request the
 * browser makes. This is incredibly powerful for:
 *  - Mocking API responses without a real backend
 *  - Testing error states (500, 404, network timeout)
 *  - Blocking analytics/ads to speed up tests
 *  - Asserting that specific requests are made
 *
 * This module covers:
 *  - page.route(): intercept and mock responses
 *  - page.routeFromHAR(): replay recorded traffic
 *  - page.waitForRequest / waitForResponse
 *  - Blocking requests (ads, tracking, images)
 *  - Simulating slow / failed networks
 */

import { test, expect } from '@playwright/test';

// ─── 1. Basic Request Mocking ─────────────────────────────────────────────────

test('01 - mock a GET request with a fake response', async ({ page }) => {
  // page.route(url, handler) intercepts matching requests.
  // This runs BEFORE the request leaves the browser.

  await page.route('**/api/user', async (route) => {
    // Fulfill the request with a mock response — the real server is never hit
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: 1,
        name: 'Test User',
        email: 'test@example.com',
      }),
    });
  });

  // Navigate to a page that calls /api/user
  await page.goto('https://demo.playwright.dev/todomvc');

  // Trigger the request manually via JS (simulating what the page would do)
  const result = await page.evaluate(async () => {
    const res = await fetch('/api/user');
    return res.json();
  });

  // The mock response is returned
  expect(result.name).toBe('Test User');
});

test('02 - mock with URL glob pattern', async ({ page }) => {
  // ** matches any path segment, * matches within a segment
  await page.route('**/posts/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ id: 99, title: 'Mocked post', userId: 1 }),
    });
  });

  await page.goto('https://demo.playwright.dev/todomvc');

  const result = await page.evaluate(async () => {
    const res = await fetch('https://jsonplaceholder.typicode.com/posts/1');
    return res.json();
  });

  expect(result.title).toBe('Mocked post');
});

test('03 - mock with regex pattern', async ({ page }) => {
  await page.route(/jsonplaceholder\.typicode\.com\/posts/, async (route) => {
    await route.fulfill({
      status: 200,
      json: [{ id: 1, title: 'Regex-mocked post' }],
    });
  });

  await page.goto('https://demo.playwright.dev/todomvc');
  const result = await page.evaluate(async () => {
    const res = await fetch('https://jsonplaceholder.typicode.com/posts');
    return res.json();
  });

  expect(result[0].title).toBe('Regex-mocked post');
});

// ─── 2. Modifying Real Responses ──────────────────────────────────────────────
//
// Fetch the real response, modify it, and return it. Great for adding
// extra fields, removing fields, or changing specific values.

test('04 - intercept and modify a real response', async ({ page }) => {
  await page.route('**/posts/1', async (route) => {
    // Make the real request
    const response = await route.fetch();
    const json = await response.json();

    // Modify the response
    json.title = 'MODIFIED: ' + json.title;
    json.injectedField = 'added by Playwright';

    // Return the modified version
    await route.fulfill({ response, json });
  });

  await page.goto('https://demo.playwright.dev/todomvc');
  const result = await page.evaluate(async () => {
    const res = await fetch('https://jsonplaceholder.typicode.com/posts/1');
    return res.json();
  });

  expect(result.title).toContain('MODIFIED:');
  expect(result.injectedField).toBe('added by Playwright');
});

// ─── 3. Simulating Error States ───────────────────────────────────────────────

test('05 - return 500 error response', async ({ page }) => {
  await page.route('**/api/fragile-endpoint', async (route) => {
    await route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'Internal Server Error' }),
    });
  });

  await page.goto('https://demo.playwright.dev/todomvc');

  const response = await page.evaluate(async () => {
    const res = await fetch('/api/fragile-endpoint');
    return { status: res.status, body: await res.json() };
  });

  expect(response.status).toBe(500);
  expect(response.body.error).toBe('Internal Server Error');
});

test('06 - abort a request (simulate network failure)', async ({ page }) => {
  // Abort the request entirely — the browser gets a network error
  await page.route('**/api/will-fail', async (route) => {
    await route.abort('failed'); // 'failed', 'timedout', 'connectionrefused'
  });

  await page.goto('https://demo.playwright.dev/todomvc');

  const error = await page.evaluate(async () => {
    try {
      await fetch('/api/will-fail');
      return null;
    } catch (e) {
      return (e as Error).message;
    }
  });

  expect(error).toBeTruthy(); // fetch throws on network error
});

// ─── 4. Blocking Requests ─────────────────────────────────────────────────────
//
// Block ads, analytics, images, and third-party scripts to speed up tests
// and prevent flakiness from external services.

test('07 - block all image requests', async ({ page }) => {
  await page.route('**/*.{png,jpg,jpeg,gif,webp,svg}', async (route) => {
    await route.abort();
  });

  // Page loads much faster without images
  await page.goto('https://playwright.dev');
  await expect(page).toHaveTitle(/Playwright/);
});

test('08 - block analytics and tracking scripts', async ({ page }) => {
  const blockedPatterns = [
    '**/google-analytics.com/**',
    '**/googletagmanager.com/**',
    '**/hotjar.com/**',
    '**/segment.com/**',
    '**/mixpanel.com/**',
  ];

  for (const pattern of blockedPatterns) {
    await page.route(pattern, (route) => route.abort());
  }

  await page.goto('https://playwright.dev');
  await expect(page).toHaveTitle(/Playwright/);
});

// ─── 5. Waiting for Specific Requests ────────────────────────────────────────

test('09 - waitForRequest and waitForResponse', async ({ page }) => {
  await page.goto('https://demo.playwright.dev/todomvc');

  // Set up the waiter BEFORE the action that triggers the request
  const [request] = await Promise.all([
    page.waitForRequest('**/todomvc**'),
    page.reload(),
  ]);

  console.log('Intercepted request URL:', request.url());
  console.log('Intercepted request method:', request.method());
});

test('10 - assert API call was made from a UI action', async ({ page }) => {
  // Intercept and record calls to a specific endpoint
  const apiCalls: string[] = [];

  await page.route('**/todos', async (route) => {
    apiCalls.push(route.request().method());
    await route.continue(); // let the real request go through
  });

  await page.goto('https://demo.playwright.dev/todomvc');
  // (In a real app, clicking "Save" might POST to /todos)

  // Verify an API call happened
  // expect(apiCalls).toContain('POST');
  console.log('Recorded API calls:', apiCalls);
});

test('11 - waitForResponse and check the response body', async ({ page }) => {
  await page.goto('https://demo.playwright.dev/todomvc');

  // Wait for a specific response and inspect it
  const [response] = await Promise.all([
    page.waitForResponse((res) => res.url().includes('todomvc') && res.status() === 200),
    page.reload(),
  ]);

  console.log('Captured response URL:', response.url());
  console.log('Captured response status:', response.status());
});

// ─── 6. Route from HAR File ───────────────────────────────────────────────────
//
// Record real traffic to a HAR file, then replay it in tests.
// This gives you realistic responses without hitting real servers.
//
// Record:  await page.routeFromHAR('fixtures/api.har', { update: true });
// Replay:  await page.routeFromHAR('fixtures/api.har');
//
// CLI recording: npx playwright open --save-har=fixtures/api.har https://example.com

test('12 - routeFromHAR concept', async ({ page }) => {
  // To record a HAR file:
  //   npx playwright open --save-har=fixtures/my-app.har https://your-app.com
  //
  // To replay in a test:
  //   await page.routeFromHAR('fixtures/my-app.har', {
  //     notFound: 'fallback',   // fallback to network for unmatched requests
  //     update: false,          // set to true to refresh the HAR
  //   });
  //
  // Perfect for:
  //   - Testing against production API shapes without hitting production
  //   - CI tests that don't have network access

  console.log('HAR recording example — see comments above');
  await page.goto('https://playwright.dev');
  await expect(page).toHaveTitle(/Playwright/);
});

// ─── 7. Throttling (simulate slow network) ───────────────────────────────────

test('13 - simulate slow 3G network with CDP', async ({ page, context }) => {
  // Chrome DevTools Protocol (Chromium only)
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    downloadThroughput: (400 * 1024) / 8, // 400 Kbps
    uploadThroughput: (200 * 1024) / 8,   // 200 Kbps
    latency: 200,                          // 200ms RTT
  });

  await page.goto('https://playwright.dev', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveTitle(/Playwright/);

  // Reset network conditions
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    downloadThroughput: -1,
    uploadThroughput: -1,
    latency: 0,
  });
});

// ─── 8. Multiple Routes: Last Registered Wins ────────────────────────────────

test('14 - unroute: remove a mock after use', async ({ page }) => {
  const mockHandler = async (route: import('@playwright/test').Route) => {
    await route.fulfill({ json: { mocked: true } });
  };

  await page.route('**/api/data', mockHandler);

  // Later, remove the mock to let real requests through
  await page.unroute('**/api/data', mockHandler);

  // Or remove ALL handlers for a URL:
  // await page.unroute('**/api/data');

  await page.goto('https://playwright.dev');
});
