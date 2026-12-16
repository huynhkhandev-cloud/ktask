import { defineConfig, devices } from '@playwright/test'

const API_PORT = 3190
const APP_PORT = 5190
const APP_URL = `http://localhost:${APP_PORT}`

// Only platform administrators create workspaces. The address is new on every
// run and shared with the test workers through the environment.
process.env.E2E_ADMIN_EMAIL ??= `admin-${Date.now().toString(36)}@ktask.test`

/**
 * Browser tests against a real API and a throwaway database. Needs MongoDB from
 * infra/docker-compose.yml. External services are blanked so a developer's
 * api/.env never sends mail or calls a provider from a test.
 */
process.env.E2E_MONGO_URI ??=
  'mongodb://localhost:27019/ktask_browser_e2e?directConnection=true'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: APP_URL,
    locale: 'en-US',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chrome',
      use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    },
  ],
  webServer: [
    {
      command: 'npm run start -w api',
      cwd: '..',
      url: `http://localhost:${API_PORT}/api/health`,
      timeout: 180_000,
      reuseExistingServer: false,
      env: {
        PORT: String(API_PORT),
        MONGO_URI: process.env.E2E_MONGO_URI,
        APP_BASE_URL: APP_URL,
        PLATFORM_ADMIN_EMAILS: process.env.E2E_ADMIN_EMAIL,
        SESSION_COOKIE_SECURE: 'false',
        REDIS_URL: '',
        S3_BUCKET: '',
        SMTP_HOST: '',
        LLM_API_KEY: '',
        SEPAY_ENABLED: 'false',
        GOOGLE_CLIENT_ID: '',
        GITHUB_CLIENT_ID: '',
      },
    },
    {
      // Vite refuses a second dev server per project; the developer may have one up.
      command: `npm run dev -- --port ${APP_PORT} --strictPort --bypass-lock`,
      url: APP_URL,
      reuseExistingServer: false,
      env: { API_PROXY_TARGET: `http://localhost:${API_PORT}` },
    },
  ],
})
