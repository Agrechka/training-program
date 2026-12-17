import { defineConfig, devices } from '@playwright/test';

// Runs against the local Supabase stack (`npx supabase start`).
// APP_PORT: another port for the dev server, so two worktrees can test at once.
const port = Number(process.env.APP_PORT ?? 5173);
const url = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium', baseURL: url },
  webServer: { command: `npm run dev -w app -- --host 127.0.0.1 --port ${port} --strictPort`, url, reuseExistingServer: true },
});
