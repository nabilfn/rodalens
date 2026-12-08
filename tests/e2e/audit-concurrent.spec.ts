import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

async function ensureSignedIn(page: import("@playwright/test").Page) {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
}

test("audit: concurrent accepts + concurrent close", async ({ page }) => {
  await ensureSignedIn(page);
  const v = await (await page.request.post("/api/v1/vehicles", { data: { make: "Audit", model: "Race", year: 2020 } })).json();
  const q = await (await page.request.post("/api/v1/quotes", {
    data: { vehicleId: v.data.id, source: "manual", adjustmentSen: 0,
      lines: [{ label: "Racing line", categoryCode: "engine_oil", quantity: 1, unitSen: 5000, lineTotalSen: 5000, partBrand: null, labourScope: null, region: null, sourceLocator: null }] },
  })).json();
  await page.request.post(`/api/v1/quotes/${q.data.id}/confirm`);
  const s = (await (await page.request.get("/api/v1/sessions")).json()).data.find((x: { vehicleId: string }) => x.vehicleId === v.data.id);
  const lines = (await (await page.request.get(`/api/v1/quotes/${q.data.id}/lines`)).json()).data;

  // Two accepts fired simultaneously (same key, same payload)
  const payload = { quoteId: q.data.id, selectedLineIds: [lines[0].id], adjustmentSen: 0, expectedStatus: "quoted", idempotencyKey: `race-${q.data.id}`, expectedAcceptedSnapshotId: null };
  const [r1, r2] = await Promise.all([
    page.request.post(`/api/v1/sessions/${s.id}/accept`, { data: payload }),
    page.request.post(`/api/v1/sessions/${s.id}/accept`, { data: payload }),
  ]);
  console.log("concurrent accept:", r1.status(), r2.status());
  const bodies = await Promise.all([r1.json(), r2.json()]);
  // Both 201 (idempotent same result) or one 201 + one 409 conflict — never two different snapshots
  const snapIds = bodies.filter((b) => b.data?.snapshotId).map((b) => b.data.snapshotId);
  expect(new Set(snapIds).size).toBeLessThanOrEqual(1);
  if (snapIds.length === 2) expect(snapIds[0]).toBe(snapIds[1]);

  // Progress to close, then race two closes with the same key
  await page.request.post(`/api/v1/sessions/${s.id}/transition`, { data: { targetStatus: "in_progress", expectedStatus: "approved" } });
  await page.request.post(`/api/v1/sessions/${s.id}/transition`, { data: { targetStatus: "work_completed", expectedStatus: "in_progress" } });
  const inv = await (await page.request.post("/api/v1/invoices", {
    data: { sessionId: s.id, adjustmentSen: 0, lines: [{ label: "Racing line", categoryCode: "engine_oil", quantity: 1, unitSen: 5000, lineTotalSen: 5000, partBrand: null, labourScope: "installed", sourceLocator: null }] },
  })).json();
  await page.request.post(`/api/v1/invoices/${inv.data.id}/confirm`);
  const rec = await (await page.request.post(`/api/v1/sessions/${s.id}/reconcile`, { data: { invoiceId: inv.data.id } })).json();
  await page.request.post(`/api/v1/reconciliations/${rec.data.reconciliationId}/confirm`, { data: { reconciliationId: rec.data.reconciliationId, resolvedAmbiguities: [] } });
  const closePayload = {
    reconciliationId: rec.data.reconciliationId,
    serviceDate: "2026-12-08",
    odometerKm: 60000,
    actualLines: [{ invoiceLineId: rec.data.matches[0].invoiceLineId, categoryCode: "engine_oil", description: "Race service (audit fixture)" }],
    idempotencyKey: `race-close-${s.id}`,
  };
  const [cl1, cl2] = await Promise.all([
    page.request.post(`/api/v1/sessions/${s.id}/close`, { data: closePayload }),
    page.request.post(`/api/v1/sessions/${s.id}/close`, { data: closePayload }),
  ]);
  console.log("concurrent close:", cl1.status(), cl2.status(), "→ both must be 201 (one wins, one idempotent)");
  expect(cl1.status()).toBe(201);
  expect(cl2.status()).toBe(201);
  // Service records must be exactly one
  const services = (await (await page.request.get(`/api/v1/vehicles/${v.data.id}/services`)).json()).data;
  const documented = services.filter((x: { provenance: string }) => x.provenance === "document_supported");
  expect(documented.length).toBe(1);
});
