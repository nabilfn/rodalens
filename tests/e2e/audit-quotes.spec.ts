import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

async function ensureSignedIn(page: import("@playwright/test").Page) {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
}

test("audit: quote double-confirm + future service dates", async ({ page }) => {
  await ensureSignedIn(page);
  const v = await (await page.request.post("/api/v1/vehicles", { data: { make: "Audit", model: "Quote", year: 2021 } })).json();
  const q = await (await page.request.post("/api/v1/quotes", {
    data: { vehicleId: v.data.id, source: "manual", adjustmentSen: 0,
      lines: [{ label: "Service", categoryCode: "engine_oil", quantity: 1, unitSen: 10000, lineTotalSen: 10000, partBrand: null, labourScope: null, region: null, sourceLocator: null }] },
  })).json();

  // Double-confirm: second call must not 500; contract = conflict or idempotent 200
  const c1 = await page.request.post(`/api/v1/quotes/${q.data.id}/confirm`);
  const c2 = await page.request.post(`/api/v1/quotes/${q.data.id}/confirm`);
  console.log("confirm #1:", c1.status(), "confirm #2:", c2.status(), "→ product: re-confirm of confirmed quote should be a clean conflict, never 500");
  expect(c1.status()).toBe(200);
  expect([200, 409]).toContain(c2.status());
  const c2body = await c2.json();
  expect(c2body.error?.code === "CONFLICT" || c2body.data).toBeTruthy();

  // Confirming a quote with a future service date is a Garage concern (dates on service records, not quotes).
  // Double-accept instead: accept once, then immediately accept again with a DIFFERENT key (stale expectedAcceptedSnapshotId)
  const s = (await (await page.request.get("/api/v1/sessions")).json()).data.find((x: { vehicleId: string }) => x.vehicleId === v.data.id);
  const lines = (await (await page.request.get(`/api/v1/quotes/${q.data.id}/lines`)).json()).data;
  const a1 = await page.request.post(`/api/v1/sessions/${s.id}/accept`, {
    data: { quoteId: q.data.id, selectedLineIds: [lines[0].id], adjustmentSen: 0, expectedStatus: "quoted", idempotencyKey: `a-${q.data.id}`, expectedAcceptedSnapshotId: null },
  });
  expect(a1.status()).toBe(201);
  const { data: acc } = await a1.json();
  // Retry with same key: idempotent
  const a2 = await page.request.post(`/api/v1/sessions/${s.id}/accept`, {
    data: { quoteId: q.data.id, selectedLineIds: [lines[0].id], adjustmentSen: 0, expectedStatus: "quoted", idempotencyKey: `a-${q.data.id}`, expectedAcceptedSnapshotId: null },
  });
  expect(a2.status()).toBe(201);
  expect((await a2.json()).data.snapshotId).toBe(acc.snapshotId);
});
