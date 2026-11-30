const { defineConfig } = require('@playwright/test');
require('dotenv').config();

module.exports = defineConfig({
  testDir: './tests',
  testMatch: ['**/*.spec.js', '**/*.spec.ts', '**/chathelper.js'],
  timeout: Number(process.env.PLAYWRIGHT_TEST_TIMEOUT_MS || 180000),
  expect: {
    timeout: 15000,
  },
  fullyParallel: false,
  retries: 0,
  workers: 4,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'reports/playwright-results.json' }]
  ],
  use: {
    baseURL: process.env.CHATBOT_BASE_URL || 'https://wa-chatbotai-d501.azurewebsites.net/',
    headless: true,
    viewport: null,
    launchOptions: {
      args: ['--start-maximized']
    },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 20000,
    navigationTimeout: 45000,
  },
});
