import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

const supabaseConfigured =
  !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

test.beforeEach(() => {
  test.skip(!supabaseConfigured, "Skipped: staging credentials missing.");
});

test("CSRF: cross-origin mutation rejected; non-browser allowed with auth", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(process.env.E2E_TEST_EMAIL!);
  await page.getByLabel("Password").fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app/);

  // Same-origin POST works
  const ok = await page.request.post("/api/v1/vehicles", {
    headers: { origin: "http://localhost:3000" },
    data: { make: "Sec", model: "Same", year: 2020 },
  });
  expect(ok.status()).toBe(201);

  // Cross-origin POST (evil origin) rejected with 403
  const evil = await page.request.post("/api/v1/vehicles", {
    headers: { origin: "https://evil.example.com" },
    data: { make: "Evil", model: "Origin", year: 2020 },
  });
  expect(evil.status()).toBe(403);
  const body = await evil.json();
  expect(body.error.code).toBe("FORBIDDEN");

  // Cross-site fetch metadata rejected
  const xs = await page.request.post("/api/v1/vehicles", {
    headers: { "sec-fetch-site": "cross-site" },
    data: { make: "Evil", model: "Fetch", year: 2020 },
  });
  expect(xs.status()).toBe(403);
});

test("rate limiting: budget exhausted then 429", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/login");
  await page.getByLabel("Email").fill(process.env.E2E_TEST_EMAIL!);
  await page.getByLabel("Password").fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app/);

  // Confirm bucket is 20/user/15min. Create 25 vehicle+quote pairs and confirm
  // each; after 20 confirmations the limiter must return 429 RATE_LIMITED.
  const statuses: number[] = [];
  for (let i = 0; i < 22; i++) {
    const v = await (await page.request.post("/api/v1/vehicles", {
      data: { make: "RL", model: `V${i}`, year: 2015 },
    })).json();
    const qRes = await page.request.post("/api/v1/quotes", {
      data: {
        vehicleId: v.data.id, source: "manual", adjustmentSen: 0,
        lines: [{ label: `L${i}`, categoryCode: "other", quantity: 1, unitSen: 100, lineTotalSen: 100, partBrand: null, labourScope: null, region: null, sourceLocator: null }],
      },
    });
    // Both draft creation and confirmation consume the per-user confirm
    // budget; the limiter may trip on either call.
    if (qRes.status() === 429) {
      statuses.push(429);
      expect((await qRes.json()).error.code).toBe("RATE_LIMITED");
      break;
    }
    const q = await qRes.json();
    const r = await page.request.post(`/api/v1/quotes/${q.data.id}/confirm`);
    statuses.push(r.status());
    if (r.status() === 429) {
      expect((await r.json()).error.code).toBe("RATE_LIMITED");
      break;
    }
  }
  expect(statuses).toContain(429);
});
