import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

const BASE = process.env.PROD_BASE_URL ?? "http://localhost:3100";
test.use({ baseURL: BASE });

async function ensureSignedIn(page: import("@playwright/test").Page) {
  await page.goto(BASE + "/app");
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
}

test("prod: lifecycle journey with console/network monitoring", async ({ page }) => {
  test.setTimeout(120_000);
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 200)); });
  page.on("response", (r) => { if (r.status() >= 500) failedRequests.push(`${r.status()} ${r.url().slice(0, 100)}`); });
  page.on("pageerror", (e) => consoleErrors.push("pageerror: " + String(e).slice(0, 200)));

  await ensureSignedIn(page);
  const v = await (await page.request.post("/api/v1/vehicles", { data: { make: "Prod", model: "Mode", year: 2022 } })).json();
  await page.request.post(`/api/v1/vehicles/${v.data.id}/odometer`, { data: { km: 8000, observedAt: "2026-12-01", source: "manual", isCorrection: false } });
  const q = await (await page.request.post("/api/v1/quotes", {
    data: { vehicleId: v.data.id, source: "manual", adjustmentSen: 0,
      lines: [{ label: "Prod service", categoryCode: "engine_oil", quantity: 1, unitSen: 15000, lineTotalSen: 15000, partBrand: null, labourScope: null, region: null, sourceLocator: null }] },
  })).json();
  expect((await page.request.post(`/api/v1/quotes/${q.data.id}/confirm`)).status()).toBe(200);
  const s = (await (await page.request.get(`${BASE}/api/v1/sessions`)).json()).data.find((x: { vehicleId: string }) => x.vehicleId === v.data.id);
  const lines = (await (await page.request.get(`${BASE}/api/v1/quotes/${q.data.id}/lines`)).json()).data;
  expect((await page.request.post(`${BASE}/api/v1/sessions/${s.id}/accept`, {
    data: { quoteId: q.data.id, selectedLineIds: [lines[0].id], adjustmentSen: 0, expectedStatus: "quoted", idempotencyKey: `prod-${q.data.id}`, expectedAcceptedSnapshotId: null },
  })).status()).toBe(201);

  // Navigate key pages in production mode; collect console errors
  for (const path of ["/app", "/app/garage", "/app/verify", "/app/maintenance", "/app/passport", "/app/expenses", "/app/budget", "/app/ask", "/app/settings"]) {
    await page.goto(BASE + path, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }

  console.log("PROD console errors:", consoleErrors.length ? JSON.stringify(consoleErrors) : "none");
  console.log("PROD failed (5xx) requests:", failedRequests.length ? JSON.stringify(failedRequests) : "none");
  // Hydration mismatch would appear as console error; assert none
  expect(consoleErrors, JSON.stringify(consoleErrors)).toHaveLength(0);
  expect(failedRequests, JSON.stringify(failedRequests)).toHaveLength(0);
});

test("prod: PWA + security spot-checks", async ({ page, browser }) => {
  const anonCtx = await browser.newContext({ storageState: undefined });
  const anon = anonCtx.request;
  const manifest = await page.request.get(BASE + "/manifest.json");
  expect(manifest.status()).toBe(200);
  const sw = await page.request.get(BASE + "/sw.js");
  expect(sw.status()).toBe(200);
  // unauthenticated API
  const anonRes = await anon.get(BASE + "/api/v1/vehicles");
  expect(anonRes.status()).toBe(401);
  await anonCtx.close();
  // CSRF
  const evil = await page.request.post(BASE + "/api/v1/vehicles", {
    headers: { origin: "https://evil.example.com" },
    data: { make: "X", model: "Y", year: 2020 },
  });
  expect([401, 403]).toContain(evil.status()); // 401 (no session in prod request ctx) acceptable
});
