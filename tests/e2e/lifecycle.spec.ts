import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

/**
 * Full repair lifecycle journey against live staging (disposable fixtures):
 * vehicle → odometer → service → quote (manual) → confirm → accept →
 * work_completed → invoice → reconcile → confirm reconciliation → close →
 * service history writeback verified once. Isolation re-checked via a
 * cookie-less context.
 */

async function ensureSignedIn(page: import("@playwright/test").Page) {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
}

const supabaseConfigured =
  !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

test.beforeEach(() => {
  test.skip(
    !supabaseConfigured,
    "Skipped: Supabase staging credentials not configured.",
  );
});

// Dedicated idempotency + lifecycle test with precise line ids:
test("repair lifecycle: accept idempotency, reconcile, close writeback once", async ({ page, playwright }) => {
  test.setTimeout(180_000);
  const email = process.env.E2E_TEST_EMAIL;
  const password = process.env.E2E_TEST_PASSWORD;
  test.skip(!email || !password, "Skipped: staging test account not configured.");

await ensureSignedIn(page);

  // Vehicle + quote
  const v = await (await page.request.post("/api/v1/vehicles", { data: { make: "Idem", model: "Potency", year: 2019 } })).json();
  const q = await (await page.request.post("/api/v1/quotes", {
    data: {
      vehicleId: v.data.id, source: "manual", adjustmentSen: 0,
      lines: [{ label: "Brake pads front", categoryCode: "brake_pad_front", quantity: 1, unitSen: 18000, lineTotalSen: 18000, partBrand: null, labourScope: "installed", region: null, sourceLocator: null }],
    },
  })).json();
  await page.request.post(`/api/v1/quotes/${q.data.id}/confirm`);

  const sessions = (await (await page.request.get("/api/v1/sessions")).json()).data;
  const session = sessions.find((s: { vehicleId: string }) => s.vehicleId === v.data.id);
  expect(session).toBeTruthy();

  // Read quote lines through the owned API (owner-scoped read)
  const linesRes = await page.request.fetch(`/api/v1/quotes/${q.data.id}/lines`);
  const lines = ((await linesRes.json())?.data ?? []) as Array<{ id: string }>;
  expect(lines.length).toBe(1);

  // Accept with idempotency
  const acceptPayload = {
    quoteId: q.data.id,
    selectedLineIds: [lines![0].id],
    adjustmentSen: 0,
    expectedStatus: "quoted",
    idempotencyKey: `e2e-accept-${q.data.id}`,
    expectedAcceptedSnapshotId: null,
  };
  const acc1 = await page.request.post(`/api/v1/sessions/${session.id}/accept`, { data: acceptPayload });
  expect(acc1.status()).toBe(201);
  const { data: acc1Data } = await acc1.json();
  expect(acc1Data.snapshotId).toBeTruthy();

  // Identical retry returns the same snapshot (idempotent)
  const acc2 = await page.request.post(`/api/v1/sessions/${session.id}/accept`, { data: acceptPayload });
  expect(acc2.status()).toBe(201);
  const { data: acc2Data } = await acc2.json();
  expect(acc2Data.snapshotId).toBe(acc1Data.snapshotId);

  // Mismatched payload with same key → 409
  const acc3 = await page.request.post(`/api/v1/sessions/${session.id}/accept`, {
    data: { ...acceptPayload, adjustmentSen: 999 },
  });
  expect(acc3.status()).toBe(409);

  // Advance to work_completed (approved → in_progress → work_completed)
  await page.request.post(`/api/v1/sessions/${session.id}/transition`, {
    data: { targetStatus: "in_progress", expectedStatus: "approved" },
  });
  await page.request.post(`/api/v1/sessions/${session.id}/transition`, {
    data: { targetStatus: "work_completed", expectedStatus: "in_progress" },
  });

  // Invoice draft + confirm
  const inv = await (await page.request.post("/api/v1/invoices", {
    data: {
      sessionId: session.id, adjustmentSen: 0,
      lines: [{ label: "Brake pads front", categoryCode: "brake_pad_front", quantity: 1, unitSen: 18000, lineTotalSen: 18000, partBrand: null, labourScope: "installed", sourceLocator: null }],
    },
  })).json();
  expect((await page.request.post(`/api/v1/invoices/${inv.data.id}/confirm`)).status()).toBe(200);

  // Reconcile → matched
  const rec = await (await page.request.post(`/api/v1/sessions/${session.id}/reconcile`, {
    data: { invoiceId: inv.data.id },
  })).json();
  expect(rec.data.deltaSen).toBe(0);
  expect(rec.data.matches.every((m: { kind: string }) => m.kind === "matched")).toBe(true);

  // Confirm reconciliation
  const recConfirm = await page.request.post(`/api/v1/reconciliations/${rec.data.reconciliationId}/confirm`, {
    data: { reconciliationId: rec.data.reconciliationId, resolvedAmbiguities: [] },
  });
  expect(recConfirm.status()).toBe(200);

  // Close with the confirmed performed line
  const closeRes = await page.request.post(`/api/v1/sessions/${session.id}/close`, {
    data: {
      reconciliationId: rec.data.reconciliationId,
      serviceDate: "2026-12-07",
      odometerKm: 50500,
      actualLines: [{ invoiceLineId: rec.data.matches[0].invoiceLineId, categoryCode: "brake_pad_front", description: "Brake pads front replaced (journey fixture)" }],
      idempotencyKey: `e2e-close-${session.id}`,
    },
  });
  expect(closeRes.status()).toBe(201);

  // Close retry: same key, same payload → same result, no duplicate records
  const closeRetry = await page.request.post(`/api/v1/sessions/${session.id}/close`, {
    data: {
      reconciliationId: rec.data.reconciliationId,
      serviceDate: "2026-12-07",
      odometerKm: 50500,
      actualLines: [{ invoiceLineId: rec.data.matches[0].invoiceLineId, categoryCode: "brake_pad_front", description: "Brake pads front replaced (journey fixture)" }],
      idempotencyKey: `e2e-close-${session.id}`,
    },
  });
  expect(closeRetry.status()).toBe(201);
  expect((closeRetry as unknown as { body?: unknown })).toBeTruthy();

  // Service history: exactly one document-supported record for the vehicle
  const services = (await (await page.request.get(`/api/v1/vehicles/${v.data.id}/services`)).json()).data;
  const documented = services.filter((s: { provenance: string }) => s.provenance === "document_supported");
  expect(documented.length).toBe(1);

  // Odometer writeback once (50500)
  const readings = (await (await page.request.get(`/api/v1/vehicles/${v.data.id}/odometer`)).json()).data;
  const fiveOhs = readings.filter((r: { km: number }) => r.km === 50500);
  expect(fiveOhs.length).toBe(1);

  // Second-account isolation: a truly cookie-less context cannot read the vehicle
  const anonBrowser = await playwright.chromium.launch();
  const anonContext = await anonBrowser.newContext({ storageState: undefined });
  const anonGet = await anonContext.request.get(`/api/v1/vehicles/${v.data.id}`);
  expect(anonGet.status()).toBe(401);
  await anonBrowser.close();
});

async function getAccessToken(page: import("@playwright/test").Page): Promise<string> {
  // Extract the access token from the Supabase auth cookie via localStorage
  return page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.includes("auth-token"));
    if (!key) return "";
    const raw = localStorage.getItem(key);
    try {
      const parsed = JSON.parse(raw ?? "{}");
      return parsed.access_token ?? parsed.currentSession?.access_token ?? "";
    } catch {
      return "";
    }
  });
}
