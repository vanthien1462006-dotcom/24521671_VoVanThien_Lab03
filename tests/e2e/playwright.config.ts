import { defineConfig, devices } from '@playwright/test'

const PORT = 4173
const BASE_URL = `http://127.0.0.1:${PORT}`

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run build -w apps/web && npm run preview -w apps/web -- --host 127.0.0.1 --port ${PORT} --strictPort`,
    cwd: '../..',
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      // Non-secret placeholders so the bundle builds without a real project.
      VITE_FIREBASE_API_KEY: 'e2e-placeholder',
      VITE_FIREBASE_AUTH_DOMAIN: 'e2e.invalid',
      VITE_FIREBASE_PROJECT_ID: 'e2e-placeholder',
      VITE_FIREBASE_APP_ID: 'e2e-placeholder',
      // Empty values override a local .env: same-origin API paths, no realtime, no error reporting.
      VITE_API_BASE_URL: '',
      VITE_PUSHER_KEY: '',
      VITE_PUSHER_CLUSTER: '',
      VITE_SENTRY_DSN: '',
    },
  },
})
