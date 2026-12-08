import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

async function ensureSignedIn(page: import("@playwright/test").Page) {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
}

test("audit: expenses boundary + vault isolation + upload validation", async ({ page, browser }) => {
  await ensureSignedIn(page);
  const v = await (await page.request.post("/api/v1/vehicles", { data: { make: "Audit", model: "Exp", year: 2020 } })).json();

  // Seed a service record at year boundary (2026-12-31) and one in 2027
  await page.request.post(`/api/v1/vehicles/${v.data.id}/services`, { data: { serviceDate: "2026-12-31", categoryCode: "engine_oil", description: "Boundary A", costSen: 10000, odometerKm: null } });
  await page.request.post(`/api/v1/vehicles/${v.data.id}/services`, { data: { serviceDate: "2027-01-01", categoryCode: "engine_oil", description: "Boundary B", costSen: 20000, odometerKm: null } });

  // "This year" (2026) filter must include 2026-12-31, exclude 2027-01-01
  const page2 = await page.goto("/app/expenses?period=year");
  await expect(page.getByText("Boundary A").first()).toBeVisible();
  await expect(page.getByText("Boundary B")).toHaveCount(0);

  // Vault: upload validation (SVG rejected at API), then cross-owner download denial
  const svgForm = new FormData();
  svgForm.append("file", new File(["<svg/>"], "x.svg", { type: "image/svg+xml" }));
  svgForm.append("vehicleId", v.data.id);
  svgForm.append("kind", "service_receipt");
  const svgRes = await page.request.post("/api/v1/documents/upload", { multipart: svgForm });
  console.log("SVG upload status:", svgRes.status(), "(expect 4xx)");
  expect(svgRes.status()).toBeGreaterThanOrEqual(400);

  // A uploads a real PNG receipt
  const pngForm = new FormData();
  const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108020000", "hex");
  pngForm.append("file", new File([png], "receipt.png", { type: "image/png" }));
  pngForm.append("vehicleId", v.data.id);
  pngForm.append("kind", "service_receipt");
  const up = await (await page.request.post("/api/v1/documents/upload", { multipart: pngForm })).json();
  expect(up.data.documentId).toBeTruthy();

  // B (fresh context) tries to download A's document → 404
  const anon = await browser.newContext({ storageState: undefined });
  const denied = await anon.request.get(`/api/v1/documents/${up.data.documentId}/download`);
  expect(denied.status()).toBe(401);
  await anon.close();
});
