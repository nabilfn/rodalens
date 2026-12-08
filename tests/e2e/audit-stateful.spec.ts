import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

const BASE = process.env.PROD_BASE_URL ?? "http://localhost:3000";

async function ensureSignedIn(page: import("@playwright/test").Page) {
  await page.goto(BASE + "/app");
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
}

test("stateful: back/forward navigation preserves correct context", async ({ page }) => {
  await ensureSignedIn(page);
  await page.goto(BASE + "/app/garage");
  await page.goto(BASE + "/app/expenses");
  await page.goBack();
  await expect(page).toHaveURL(/garage/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(/expenses/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("stateful: expired/invalid session cookie → clean redirect, no crash", async ({ page, browser }) => {
  const ctx = await browser.newContext({ storageState: undefined });
  const p = await ctx.newPage();
  // Forge an invalid auth cookie
  await p.context().addCookies([{ name: "sb-flhuldoorqvnporzsayh-auth-token", value: "base64-invalid", url: BASE }]);
  await p.goto(BASE + "/app");
  await expect(p).toHaveURL(/\/login/, { timeout: 15_000 });
  await ctx.close();
});

test("stateful: two tabs same account — vehicle switch in one reflects in other after reload", async ({ browser }) => {
  test.setTimeout(60_000);
  const ctx = await browser.newContext({ storageState: undefined });
  const page1 = await ctx.newPage();
  await page1.goto(BASE + "/login");
  await page1.getByLabel("Email").fill(process.env.E2E_TEST_EMAIL!);
  await page1.getByLabel("Password").fill(process.env.E2E_TEST_PASSWORD!);
  await page1.getByRole("button", { name: "Sign in" }).click();
  await expect(page1).toHaveURL(/\/app/);
  const page2 = await ctx.newPage();
  await page2.goto(BASE + "/app");
  // create a vehicle in tab1
  await page1.request.post(`${BASE}/api/v1/vehicles`, { data: { make: "TabSync", model: "Two", year: 2020 } });
  // tab2 after reload sees it in Garage (server components fetch fresh)
  await page2.goto(BASE + "/app/garage");
  await page2.screenshot({ path: "test-results/tab2-garage.png", fullPage: true });
  const names = await page2.evaluate(() => Array.from(document.querySelectorAll("li p, li .font-medium")).map((e) => e.textContent?.trim()).slice(0, 10));
  console.log("GARAGE LIST:", JSON.stringify(names));
  const count = await page2.getByText("TabSync").count();
  expect(count, `TabSync visible count, list=${JSON.stringify(names)}`).toBeGreaterThan(0);
  await ctx.close();
});

test("stateful: repeated button presses on save reading — no duplicate rows in UI list", async ({ page }) => {
  await ensureSignedIn(page);
  const v = await (await page.request.post(`${BASE}/api/v1/vehicles`, { data: { make: "Stateful", model: "Dupes", year: 2020 } })).json();
  // Simulate the double-tap dedupe: two identical rapid submissions
  await Promise.all([
    page.request.post(`${BASE}/api/v1/vehicles/${v.data.id}/odometer`, { data: { km: 7777, observedAt: "2026-12-08", source: "manual", isCorrection: false } }),
    page.request.post(`${BASE}/api/v1/vehicles/${v.data.id}/odometer`, { data: { km: 7777, observedAt: "2026-12-08", source: "manual", isCorrection: false } }),
  ]);
  await page.goto(`${BASE}/app/garage/${v.data.id}`);
  const count = await page.getByText("7,777").count();
  console.log("UI rows showing 7,777:", count);
  expect(count).toBeLessThanOrEqual(1); // dedupe keeps the list clean
});
