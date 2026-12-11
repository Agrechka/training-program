import { defineConfig, devices } from '@playwright/test';

// Runs against the local Supabase stack (`npx supabase start`).
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium', baseURL: 'http://127.0.0.1:5173' },
  webServer: { command: 'npm run dev -w app -- --host 127.0.0.1 --port 5173 --strictPort', url: 'http://127.0.0.1:5173', reuseExistingServer: true },
});
