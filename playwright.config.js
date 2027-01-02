import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.js',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000, // the first test of a worker also starts Java
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://127.0.0.1:8137' },
  webServer: { command: 'node tools/serve.mjs 8137', url: 'http://127.0.0.1:8137/app/ide/', reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'], testMatch: /(runtime|ide|learning)\.spec\.js/ },
    // The engine of Safari, as on iPads.
    { name: 'webkit', use: devices['Desktop Safari'], testMatch: /(runtime|ide|learning)\.spec\.js/ },
  ],
});
