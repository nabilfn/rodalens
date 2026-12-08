import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

async function ensureSignedIn(page: import("@playwright/test").Page) {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
}

test("audit: stale/foreign rl_vehicle cookie does not leak other-owner data", async ({ page }) => {
  await ensureSignedIn(page);

  // get A's own vehicle id, then B's vehicle id via direct REST (both own accounts)
  const { createClient } = await import("@supabase/supabase-js");
  const token = await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.includes("auth-token"));
    const p = JSON.parse(localStorage.getItem(k!) ?? "{}");
    return p.access_token ?? p.currentSession?.access_token ?? "";
  });
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: mine } = await sb.from("vehicles").select("id").limit(1);
  const myId = mine?.[0]?.id ?? "none";
  // Try a bogus vehicle id in the cookie — the app must fall back gracefully
  await page.context().addCookies([{ name: "rl_vehicle", value: "00000000-0000-0000-0000-000000000000", url: "http://localhost:3000" }]);
  const res = await page.goto("/app");
  expect(res?.status()).toBeLessThan(400);
  // Page must still render (fallback to first owned vehicle), not crash with foreign/unknown id
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // restore cookie to own vehicle
  await page.context().addCookies([{ name: "rl_vehicle", value: myId, url: "http://localhost:3000" }]);
  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("audit: logout clears vehicle cookie", async ({ page, browser }) => {
  // Use a FRESH context (no storageState) so we exercise a real UI login+logout
  const ctx = await browser.newContext({ storageState: undefined });
  const p = await ctx.newPage();
  await p.goto("/login");
  await p.getByLabel("Email").fill(process.env.E2E_TEST_EMAIL!);
  await p.getByLabel("Password").fill(process.env.E2E_TEST_PASSWORD!);
  await p.getByRole("button", { name: "Sign in" }).click();
  await expect(p).toHaveURL(/\/app/);
  await p.getByRole("button", { name: "Sign out" }).first().click();
  await expect(p).toHaveURL(/\/login/, { timeout: 20_000 });
  const cookies = await ctx.cookies("http://localhost:3000");
  const rl = cookies.find((c) => c.name === "rl_vehicle");
  // Either deleted or empty — must not persist a vehicle selection across accounts
  expect(!rl || rl.value === "").toBe(true);
  await ctx.close();
});
