import { defineConfig } from '@playwright/test'

// E2E_CHANNEL=msedge|chrome uses an installed browser; otherwise bundled chromium
// (npx playwright install chromium).
export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:4173',
    channel: process.env.E2E_CHANNEL || undefined,
    viewport: { width: 1600, height: 1000 },
    acceptDownloads: true,
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
    timeout: 180_000,
  },
})
