import { defineConfig, devices } from "@playwright/test";
import { config as loadEnv } from "dotenv";

// Load .env.local so staging e2e runs against the configured Supabase project.
loadEnv({ path: ".env.local" });

/**
 * E2E requires a configured Supabase environment (local dev project) with
 * NEXT_PUBLIC_SUPABASE_URL/KEY and APP_URL set. Without credentials the run
 * is skipped — never faked. Set E2E_BASE_URL to target a running dev server.
 */
const supabaseConfigured =
  !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  workers: 1,
  // Without a configured Supabase environment the dev server cannot start;
  // the spec skips itself explicitly rather than faking results.
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: "test-results/.auth-state.json" },
      dependencies: ["setup"],
    },
  ],
  webServer:
    supabaseConfigured && !process.env.E2E_BASE_URL
      ? {
          command: "npm run dev",
          url: "http://localhost:3000",
          reuseExistingServer: true,
          timeout: 60_000,
          // Next.js needs the Supabase vars at runtime; the config process
          // loaded .env.local via dotenv, so forward them explicitly.
          env: {
            ...process.env,
            NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
            NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
          },
        }
      : undefined,
});
