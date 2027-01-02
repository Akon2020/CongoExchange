import { defineConfig } from '@playwright/test';

const PORT = 3100;

/**
 * Parcours contre une véritable API et une base vide, voir README. Ils s'enchaînent : chacun part
 * des comptes créés par le précédent.
 */
export default defineConfig({
  testDir: 'tests/bout-en-bout',
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1440, height: 960 },
    actionTimeout: 15_000,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm start',
    env: { PORT: String(PORT) },
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
});
