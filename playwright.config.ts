import { defineConfig, devices } from '@playwright/test';

const BACKEND_JWT_SECRET =
  process.env.JWT_SECRET || 'playwright-e2e-test-secret-minimum-32-chars-long';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'npm --prefix backend run start',
      url: 'http://localhost:3001/health',
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        NODE_ENV: 'development',
        PORT: '3001',
        CORS_ORIGIN: 'http://localhost:4173,http://127.0.0.1:4173',
        JWT_SECRET: BACKEND_JWT_SECRET,
        UPLOADS_DIR: 'uploads',
        LOG_LEVEL: 'warn',
      },
    },
    {
      command: 'npm --prefix frontend run preview -- --host localhost --port 4173 --strictPort',
      url: 'http://localhost:4173',
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
