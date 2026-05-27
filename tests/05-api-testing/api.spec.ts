/**
 * MODULE 05 — API Testing
 *
 * Playwright can make HTTP requests directly — no browser needed.
 * This is perfect for:
 *  - Testing REST APIs standalone
 *  - Setting up test data before a UI test
 *  - Asserting that a form submission hits the right endpoint
 *
 * This module covers:
 *  - `request` fixture for API calls
 *  - GET, POST, PUT, PATCH, DELETE
 *  - Response assertions
 *  - Reusing authentication tokens
 *  - API setup for UI tests (seed data via API, not UI)
 */

import { test, expect, APIRequestContext } from '@playwright/test';

// Public test API — JSONPlaceholder
const BASE = 'https://jsonplaceholder.typicode.com';

// ─── 1. Basic GET Request ─────────────────────────────────────────────────────

test('01 - GET request and response validation', async ({ request }) => {
  const response = await request.get(`${BASE}/posts/1`);

  // Status code
  expect(response.status()).toBe(200);
  expect(response.ok()).toBe(true); // status in [200, 299]

  // Response body as JSON
  const body = await response.json();
  expect(body).toMatchObject({
    id: 1,
    userId: 1,
  });
  expect(body.title).toBeTruthy();
  expect(typeof body.body).toBe('string');
});

test('02 - GET list and check array shape', async ({ request }) => {
  const response = await request.get(`${BASE}/posts`);

  expect(response.status()).toBe(200);
  const posts = await response.json();

  expect(Array.isArray(posts)).toBe(true);
  expect(posts.length).toBeGreaterThan(0);

  // Check first item has the expected keys
  expect(posts[0]).toHaveProperty('id');
  expect(posts[0]).toHaveProperty('title');
  expect(posts[0]).toHaveProperty('userId');
});

test('03 - GET with query parameters', async ({ request }) => {
  // Filter posts by userId=1
  const response = await request.get(`${BASE}/posts`, {
    params: { userId: '1' },
  });

  expect(response.ok()).toBe(true);
  const posts = await response.json();
  posts.forEach((p: { userId: number }) => {
    expect(p.userId).toBe(1);
  });
});

// ─── 2. POST Request ──────────────────────────────────────────────────────────

test('04 - POST request with JSON body', async ({ request }) => {
  const newPost = {
    title: 'Playwright API Test',
    body: 'Testing with Playwright is great!',
    userId: 42,
  };

  const response = await request.post(`${BASE}/posts`, {
    data: newPost,
  });

  expect(response.status()).toBe(201); // Created

  const created = await response.json();
  expect(created.title).toBe(newPost.title);
  expect(created.body).toBe(newPost.body);
  expect(created.userId).toBe(newPost.userId);
  expect(created.id).toBeDefined(); // server assigned an ID
});

test('05 - POST with form data', async ({ request }) => {
  const response = await request.post(`${BASE}/posts`, {
    form: {
      title: 'Form data post',
      body: 'Sent as application/x-www-form-urlencoded',
      userId: '1',
    },
  });

  // JSONPlaceholder accepts form data too
  expect(response.ok()).toBe(true);
});

// ─── 3. PUT and PATCH ─────────────────────────────────────────────────────────

test('06 - PUT request (replace entire resource)', async ({ request }) => {
  const response = await request.put(`${BASE}/posts/1`, {
    data: {
      id: 1,
      title: 'Updated title',
      body: 'Updated body',
      userId: 1,
    },
  });

  expect(response.status()).toBe(200);
  const updated = await response.json();
  expect(updated.title).toBe('Updated title');
});

test('07 - PATCH request (partial update)', async ({ request }) => {
  const response = await request.patch(`${BASE}/posts/1`, {
    data: { title: 'Patched title only' },
  });

  expect(response.status()).toBe(200);
  const patched = await response.json();
  expect(patched.title).toBe('Patched title only');
});

// ─── 4. DELETE Request ────────────────────────────────────────────────────────

test('08 - DELETE request', async ({ request }) => {
  const response = await request.delete(`${BASE}/posts/1`);
  expect(response.status()).toBe(200); // JSONPlaceholder returns 200, real APIs often return 204
});

// ─── 5. Response Headers ──────────────────────────────────────────────────────

test('09 - validate response headers', async ({ request }) => {
  const response = await request.get(`${BASE}/posts/1`);

  const contentType = response.headers()['content-type'];
  expect(contentType).toContain('application/json');

  // Check all headers
  const headers = response.headers();
  console.log('Response headers:', headers);
});

// ─── 6. Authentication Headers ────────────────────────────────────────────────

test('10 - send Authorization header', async ({ request }) => {
  const response = await request.get(`${BASE}/posts/1`, {
    headers: {
      Authorization: 'Bearer my-test-token',
      'X-Custom-Header': 'playwright-test',
    },
  });

  // JSONPlaceholder ignores auth headers but real APIs check them
  expect(response.ok()).toBe(true);
});

// ─── 7. Create APIRequestContext with Base URL and Auth ───────────────────────

test('11 - reusable APIRequestContext with defaults', async ({ playwright }) => {
  // Create a context with shared defaults — useful for authenticated APIs
  const apiContext: APIRequestContext = await playwright.request.newContext({
    baseURL: BASE,
    extraHTTPHeaders: {
      Authorization: 'Bearer shared-token',
      Accept: 'application/json',
    },
  });

  const response = await apiContext.get('/posts/1');
  expect(response.ok()).toBe(true);

  await apiContext.dispose(); // always dispose custom contexts
});

// ─── 8. Using the API to Seed Data for UI Tests ───────────────────────────────
//
// The #1 tip for fast, reliable UI tests: set up test data via the API,
// not by clicking through the UI. This makes your tests much faster.

test('12 - API seeding pattern for UI tests', async ({ request, page }) => {
  // STEP 1: Create test data via API (fast)
  const postResponse = await request.post(`${BASE}/posts`, {
    data: { title: 'Seeded via API', body: 'Content', userId: 1 },
  });
  const seededPost = await postResponse.json();
  expect(postResponse.status()).toBe(201);

  // STEP 2: Use the seeded ID in your UI test (navigate to it directly)
  // In a real app: await page.goto(`/posts/${seededPost.id}`);
  console.log(`Seeded post ID: ${seededPost.id}`);

  // This pattern avoids slow UI flows for test setup.
  // Only test the specific feature you're testing in the UI.
  await page.goto('https://demo.playwright.dev/todomvc');
  await expect(page).toHaveTitle(/TodoMVC/);
});

// ─── 9. Error Handling & Edge Cases ──────────────────────────────────────────

test('13 - assert 404 response', async ({ request }) => {
  const response = await request.get(`${BASE}/posts/99999`);
  expect(response.status()).toBe(404);
  expect(response.ok()).toBe(false);
});

test('14 - response body as text and buffer', async ({ request }) => {
  const response = await request.get(`${BASE}/posts/1`);

  // As text
  const text = await response.text();
  expect(text).toContain('"id": 1');

  // As buffer (for binary responses like images, PDFs)
  // const buffer = await response.body();
  // expect(buffer.byteLength).toBeGreaterThan(0);
});

// ─── 10. Intercept Browser Requests with request context ─────────────────────
//
// See Module 07 for network interception (mocking responses in the browser).
// This module covers pure API testing without a browser.
