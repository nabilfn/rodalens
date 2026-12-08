import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

async function ensureSignedIn(page: import("@playwright/test").Page) {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
}

test("audit: XSS in expense labels + budget contribution edges", async ({ page }) => {
  await ensureSignedIn(page);
  const v = await (await page.request.post("/api/v1/vehicles", { data: { make: "Audit", model: "Xss", year: 2020 } })).json();

  // XSS via service description: must render as text, never execute
  await page.request.post(`/api/v1/vehicles/${v.data.id}/services`, {
    data: { serviceDate: "2026-12-01", categoryCode: "other", description: '<img src=x onerror="window.__xss=1"> <script>window.__xss=1</script>', costSen: 1000, odometerKm: null },
  });
  await page.goto("/app/expenses");
  await expect(page.getByText("window.__xss=1").first()).toBeVisible(); // text visible = escaped
  const xss = await page.evaluate(() => (window as unknown as { __xss?: boolean }).__xss);
  expect(xss).toBeUndefined(); // script did NOT execute

  // Budget: contribution 0 / negative / huge
  await page.goto("/app/budget?contribution=0");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("/app/budget?contribution=-500");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("/app/budget?contribution=99999999");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("audit: passport PDF download works and is a real PDF", async ({ page }) => {
  await ensureSignedIn(page);
  const v = await (await page.request.post("/api/v1/vehicles", { data: { make: "Audit", model: "Pdf", year: 2021 } })).json();
  const res = await page.request.get(`/api/v1/vehicles/${v.data.id}/passport`);
  expect(res.status()).toBe(200);
  const headers = res.headers();
  expect(headers["content-type"]).toContain("application/pdf");
  expect(headers["content-disposition"]).toContain(".pdf");
  expect(headers["cache-control"]).toBe("no-store");
  const body = await res.body();
  expect(body[0]).toBe(0x25); // %PDF magic
});
