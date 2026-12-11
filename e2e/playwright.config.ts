import { defineConfig, devices } from '@playwright/test'

// E2E against the real venue server (API + embedded client) at :8080.
// Requires Postgres up + migrated and the client built into webui/dist.
// `make e2e` from the repo root does all of that; or run the app yourself and
// `npm test` here.
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:8080',
    trace: 'on',
    // SLOWMO=1000 (ms) slows every action so you can watch it happen.
    launchOptions: { slowMo: Number(process.env.SLOWMO ?? 0) },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'go run ./cmd/server',
    cwd: '..',
    env: {
      DATABASE_URL: 'postgres://restaurant:restaurant@localhost:5433/restaurant?sslmode=disable',
      PORT: '8080',
    },
    url: 'http://localhost:8080/healthz',
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
