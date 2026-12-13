const { defineConfig, devices } = require('@playwright/test');

// The full stack must already be running (npm run dev, or docker compose up) with migrations and seed data applied.
// Dev server: http://localhost:5173   Docker stack: E2E_BASE_URL=http://localhost:8080
module.exports = defineConfig({
  testDir: './tests',
  timeout: 30000,
  retries: 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
