import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.e2e.ts',
  workers: 1,
  fullyParallel: false,
  timeout: 90000,
  expect: { timeout: 15000 },
  reporter: [['./tests/e2e/safe-reporter.cjs']],
  use: {
    actionTimeout: 10000,
    baseURL: 'http://127.0.0.1:4179/paradox-mujun/',
    browserName: 'chromium',
    headless: true,
    trace: 'off',
    video: 'off',
    screenshot: 'off',
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4179 --strictPort',
    url: 'http://127.0.0.1:4179/paradox-mujun/',
    reuseExistingServer: false,
    timeout: 60000,
    stdout: 'ignore',
    stderr: 'ignore',
  },
});
