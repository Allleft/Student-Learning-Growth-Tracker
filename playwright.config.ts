import { defineConfig } from '@playwright/test'

const isolated = process.env.STACKER_RC_TEST === '1'
const url = isolated ? 'http://127.0.0.1:8167' : 'http://127.0.0.1:8157'
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  use: { baseURL: url, browserName: 'chromium', trace: 'retain-on-failure' },
  webServer: {
    command: isolated ? 'npm run dev -- --port 8167' : 'npm run dev',
    url,
    reuseExistingServer: !isolated && !process.env.CI,
  },
})
