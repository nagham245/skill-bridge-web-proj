import { defineConfig, devices } from '@playwright/test';

// End-to-end tests run against the real backend (start it first: `npm run dev` in the repo root,
// with a migrated and seeded database). The frontend dev server is started automatically.
export default defineConfig({
  testDir: './e2e',
  // Named *.e2e.ts (not *.spec.ts) so the backend's Jest run at the repo root doesn't pick them up.
  testMatch: '**/*.e2e.ts',
  // Deletes the users, projects and skills the suite created (see e2e/global-teardown.ts).
  globalTeardown: './e2e/global-teardown.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
