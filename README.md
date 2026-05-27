# Playwright Testing Tutorial

A hands-on, complete tutorial for learning Playwright — from zero to production-ready tests.

## Table of Contents

1. [Getting Started](#getting-started)
2. [Tutorial Modules](#tutorial-modules)
3. [Running Tests](#running-tests)
4. [Project Structure](#project-structure)
5. [Tips & Tricks](#tips--tricks)

---

## Getting Started

### Prerequisites
- Node.js 18+ (LTS recommended)
- npm or yarn

### Installation

```bash
# Clone this repo
git clone https://github.com/manmohanreddy/playwright-tutorial.git
cd playwright-tutorial

# Install dependencies
npm install

# Install browsers (Chromium, Firefox, WebKit)
npx playwright install

# Install system dependencies (Linux only)
npx playwright install-deps
```

### Quick Start — Run All Tests

```bash
npm test
```

### Open the Interactive UI Mode (recommended for learning)

```bash
npm run test:ui
```

---

## Tutorial Modules

| Module | Topic | Key Concepts |
|--------|-------|-------------|
| [01](./tests/01-getting-started/) | Getting Started | First test, browser lifecycle, pages |
| [02](./tests/02-locators/) | Locators | CSS, ARIA, text, chaining, filtering |
| [03](./tests/03-assertions/) | Assertions | `expect`, auto-retry, soft assertions |
| [04](./tests/04-interactions/) | Page Interactions | Click, fill, select, drag, keyboard |
| [05](./tests/05-api-testing/) | API Testing | REST calls, response validation |
| [06](./tests/06-visual-testing/) | Visual Testing | Screenshots, snapshot comparisons |
| [07](./tests/07-network-mocking/) | Network & Mocking | Intercept, mock, abort requests |
| [08](./tests/08-authentication/) | Authentication | Login flows, session storage reuse |
| [09](./tests/09-page-object-model/) | Page Object Model | Maintainable test architecture |
| [10](./tests/10-fixtures-and-hooks/) | Fixtures & Hooks | Custom fixtures, before/after hooks |
| [11](./tests/11-advanced-tips/) | Advanced Tips | Parallelism, tags, retries, CI/CD |

---

## Running Tests

```bash
# Run all tests
npm test

# Run with headed browser (see the browser)
npm run test:headed

# Open the interactive UI explorer
npm run test:ui

# Debug a specific test (step-through mode)
npm run test:debug

# Run only Chromium tests
npm run test:chromium

# Run tests tagged @smoke
npm run test:smoke

# Run a specific test file
npx playwright test tests/02-locators/locators.spec.ts

# Run a specific test by name
npx playwright test -g "should find element by role"

# Run with codegen (record a test by clicking)
npm run codegen

# Show the HTML report after a test run
npm run test:report
```

---

## Project Structure

```
playwright-tutorial/
├── playwright.config.ts          # Central configuration
├── package.json
├── tests/
│   ├── 01-getting-started/
│   │   └── first-test.spec.ts
│   ├── 02-locators/
│   │   └── locators.spec.ts
│   ├── 03-assertions/
│   │   └── assertions.spec.ts
│   ├── 04-interactions/
│   │   └── interactions.spec.ts
│   ├── 05-api-testing/
│   │   └── api.spec.ts
│   ├── 06-visual-testing/
│   │   └── visual.spec.ts
│   ├── 07-network-mocking/
│   │   └── network-mocking.spec.ts
│   ├── 08-authentication/
│   │   ├── auth.setup.ts
│   │   └── authenticated.spec.ts
│   ├── 09-page-object-model/
│   │   ├── pages/
│   │   │   ├── TodoPage.ts
│   │   │   └── LoginPage.ts
│   │   └── todo-pom.spec.ts
│   ├── 10-fixtures-and-hooks/
│   │   └── fixtures.spec.ts
│   └── 11-advanced-tips/
│       └── advanced.spec.ts
├── playwright/
│   └── .auth/                    # Saved auth state (git-ignored)
├── test-results/                 # Artifacts: screenshots, videos, traces
└── playwright-report/            # HTML report
```

---

## Tips & Tricks

### Use `--ui` mode while learning
The UI mode shows a timeline, network, console, and lets you travel back in time to see what the page looked like at any test step.

### Use `codegen` to generate test code
```bash
npx playwright codegen https://example.com
```
Click around and Playwright records the locators and actions for you.

### Use the Playwright VS Code Extension
Install the **Playwright Test for VSCode** extension to run and debug individual tests right from the editor.

### Check the Trace Viewer for failing CI tests
Download the `trace.zip` artifact from CI and open it:
```bash
npx playwright show-trace trace.zip
```

### Useful environment variables
```bash
PWDEBUG=1               # Enable step-through debugger
PWDEBUG=console         # Log to console instead of opening browser
DEBUG=pw:api            # Low-level API logs
BASE_URL=http://staging npm test  # Override base URL
```
