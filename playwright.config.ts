import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 45000,
  expect: { timeout: 15000 },
  use: { baseURL: 'http://localhost:3001', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm exec vite --host 127.0.0.1 --port 3001 --strictPort',
    url: 'http://localhost:3001/api/config',
    reuseExistingServer: false,
    timeout: 120000,
    env: {
      ING_TUBO_TEST_ADAPTER: '1',
      NODE_ENV: 'test',
      APP_ORIGIN: 'http://localhost:3001',
      OPENAI_API_KEY: '',
      AI_MODEL: '',
    },
  },
})
