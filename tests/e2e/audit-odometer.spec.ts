import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

async function ensureSignedIn(page: import("@playwright/test").Page) {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
}

test("audit: odometer input edge cases", async ({ page }) => {
  await ensureSignedIn(page);
  // Create a fresh vehicle for the audit
  const v = await (await page.request.post("/api/v1/vehicles", { data: { make: "Audit", model: "Odo", year: 2020 } })).json();

  // future date accepted? (product decision: recorded readings in the future are suspicious)
  const future = await page.request.post(`/api/v1/vehicles/${v.data.id}/odometer`, {
    data: { km: 5000, observedAt: "2027-06-01", source: "manual", isCorrection: false },
  });
  console.log("future-date status:", future.status()); // recorded for register

  // decimal km rejected by schema
  const dec = await page.request.post(`/api/v1/vehicles/${v.data.id}/odometer`, {
    data: { km: 5000.5, observedAt: "2026-12-01", source: "manual", isCorrection: false },
  });
  expect(dec.status()).toBeGreaterThanOrEqual(400);

  // huge value rejected
  const huge = await page.request.post(`/api/v1/vehicles/${v.data.id}/odometer`, {
    data: { km: 99999999, observedAt: "2026-12-01", source: "manual", isCorrection: false },
  });
  expect(huge.status()).toBeGreaterThanOrEqual(400);

  // zero km allowed (new car / reset)
  const zero = await page.request.post(`/api/v1/vehicles/${v.data.id}/odometer`, {
    data: { km: 0, observedAt: "2026-01-01", source: "manual", isCorrection: false },
  });
  console.log("zero-km status:", zero.status());

  // equal consecutive values allowed (car not driven)
  const eq = await page.request.post(`/api/v1/vehicles/${v.data.id}/odometer`, {
    data: { km: 5000, observedAt: "2026-12-02", source: "manual", isCorrection: false },
  });
  console.log("equal-value status:", eq.status());

  // duplicate reading same day + same km — potential dup data issue
  const dup = await page.request.post(`/api/v1/vehicles/${v.data.id}/odometer`, {
    data: { km: 5000, observedAt: "2026-12-02", source: "manual", isCorrection: false },
  });
  console.log("duplicate same-day reading status:", dup.status(), "→ product question: should dedupe or flag");

  void future; void zero; void dup;
});
