import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright Configuration File
 *
 * This config demonstrates common real-world settings.
 * Docs: https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  // Directory containing all test files
  testDir: './tests',

  // Run tests inside each file in parallel
  fullyParallel: true,

  // Fail the build on CI if tests are accidentally left with .only
  forbidOnly: !!process.env.CI,

  // Retry failed tests: 2 times on CI, 0 locally
  retries: process.env.CI ? 2 : 0,

  // Number of parallel workers: use 50% of CPUs on CI, default locally
  workers: process.env.CI ? '50%' : undefined,

  // Reporter configuration
  reporter: [
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['list'],
    // Uncomment for CI/CD integration:
    // ['junit', { outputFile: 'results.xml' }],
    // ['github'],
  ],

  // Global settings applied to every test
  use: {
    // Base URL — set via env var or default to a demo site
    baseURL: process.env.BASE_URL || 'https://demo.playwright.dev/todomvc',

    // Capture screenshot on failure only
    screenshot: 'only-on-failure',

    // Record video on first retry only (saves disk space)
    video: 'on-first-retry',

    // Attach trace on first retry for debugging
    trace: 'on-first-retry',

    // Browser context options
    viewport: { width: 1280, height: 720 },

    // Ignore HTTPS errors (useful for staging environments and CI containers)
    ignoreHTTPSErrors: true,

    // Default navigation timeout
    navigationTimeout: 30_000,

    // Default action timeout (click, fill, etc.)
    actionTimeout: 10_000,
  },

  // Global test timeout (per test)
  timeout: 60_000,

  // Expect assertion timeout
  expect: {
    timeout: 5_000,
  },

  // Output folder for artifacts (screenshots, videos, traces)
  outputDir: 'test-results/',

  // Projects let you run tests across multiple browsers/devices
  projects: [
    // ─── Desktop Browsers ───────────────────────────────────────────────
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },

    // ─── Mobile Emulation ───────────────────────────────────────────────
    {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'Mobile Safari',
      use: { ...devices['iPhone 13'] },
    },

    // ─── Auth Setup Project (runs before tests that need login) ─────────
    // {
    //   name: 'setup',
    //   testMatch: /.*\.setup\.ts/,
    // },
    // {
    //   name: 'authenticated',
    //   use: {
    //     ...devices['Desktop Chrome'],
    //     storageState: 'playwright/.auth/user.json',
    //   },
    //   dependencies: ['setup'],
    // },
  ],

  // Global setup / teardown scripts
  // globalSetup: './global-setup.ts',
  // globalTeardown: './global-teardown.ts',
});
