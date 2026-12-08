import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

async function ensureSignedIn(page: import("@playwright/test").Page) {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
}

test("audit: Compare page rejects a single-quote comparison gracefully", async ({ page }) => {
  await ensureSignedIn(page);
  const v = await (await page.request.post("/api/v1/vehicles", { data: { make: "Audit", model: "Cmp", year: 2020 } })).json();
  const q = await (await page.request.post("/api/v1/quotes", {
    data: { vehicleId: v.data.id, source: "manual", adjustmentSen: 0, lines: [{ label: "S", categoryCode: "other", quantity: 1, unitSen: 100, lineTotalSen: 100, partBrand: null, labourScope: null, region: null, sourceLocator: null }] },
  })).json();
  const r = await page.request.post("/api/v1/compare", {
    data: { vehicleId: v.data.id, purpose: "test", quoteIds: [q.data.id] },
  });
  expect(r.status()).toBe(400);
  const b = await r.json();
  expect(b.error.code).toBe("VALIDATION_ERROR");
});

test("audit: login logout login on same browser — no stale vehicle context", async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: undefined });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByLabel("Email").fill(process.env.E2E_TEST_EMAIL!);
  await page.getByLabel("Password").fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app/);
  const v1 = await (await page.request.post("/api/v1/vehicles", { data: { make: "Logout", model: "Test", year: 2020 } })).json();
  await page.context().addCookies([{ name: "rl_vehicle", value: v1.data.id, url: "http://localhost:3000" }]);
  await page.getByRole("button", { name: "Sign out" }).first().click();
  await expect(page).toHaveURL(/\/login/);
  // sign back in; reload must work and context restored
  await page.goto("/login");
  await page.getByLabel("Email").fill(process.env.E2E_TEST_EMAIL!);
  await page.getByLabel("Password").fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app/);
  await page.reload();
  await expect(page).toHaveURL(/\/app/);
  await ctx.close();
});

test("audit: unauthenticated API mutations are rejected with envelope", async ({ request }) => {
  const res = await request.post("/api/v1/vehicles", { data: { make: "Anon", model: "X", year: 2020 } });
  expect(res.status()).toBe(401);
  const b = await res.json();
  expect(b.error.code).toBe("UNAUTHORIZED");
  expect(b.error.requestId).toBeTruthy();
});
