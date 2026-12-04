import { defineConfig, devices } from "@playwright/test";

/**
 * E2E requires a configured Supabase environment (local dev project) with
 * NEXT_PUBLIC_SUPABASE_URL/KEY and APP_URL set. Without credentials the run
 * is skipped — never faked. Set E2E_BASE_URL to target a running dev server.
 */
const supabaseConfigured =
  !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  // Without a configured Supabase environment the dev server cannot start;
  // the spec skips itself explicitly rather than faking results.
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer:
    supabaseConfigured && !process.env.E2E_BASE_URL
      ? {
          command: "npm run dev",
          url: "http://localhost:3000",
          reuseExistingServer: true,
          timeout: 60_000,
        }
      : undefined,
});
