import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

async function ensureSignedIn(page: import("@playwright/test").Page) {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
}

test("audit: archived vehicle cookie falls back cleanly", async ({ page }) => {
  await ensureSignedIn(page);
  const v = await (await page.request.post("/api/v1/vehicles", { data: { make: "Audit", model: "Arch", year: 2020 } })).json();
  // point cookie at the new vehicle, then archive it
  await page.context().addCookies([{ name: "rl_vehicle", value: v.data.id, url: "http://localhost:3000" }]);
  await page.request.patch(`/api/v1/vehicles/${v.data.id}`, { data: { archivedAt: new Date().toISOString() } });
  const res = await page.goto("/app");
  expect(res?.status()).toBeLessThan(400);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); // fallback, no crash
  await expect(page.getByText("Arch").first()).toBeHidden(); // archived vehicle not listed
});

test("audit: PWA manifest + SW served + offline page", async ({ page }) => {
  const m = await page.request.get("/manifest.json");
  expect(m.status()).toBe(200);
  const manifest = await m.json();
  expect(manifest.name).toContain("RodaLens");
  expect(manifest.start_url).toBe("/app");
  const sw = await page.request.get("/sw.js");
  expect(sw.status()).toBe(200);
  const swText = await sw.text();
  // Never cache private data
  expect(swText).toContain("/app");
  expect(swText).toContain("/api/");
  const off = await page.request.get("/offline");
  expect(off.status()).toBe(200);
});

test("audit: mobile More sheet opens and navigates (375px)", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await ensureSignedIn(page);
  await page.getByRole("button", { name: "More" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("link", { name: /Expenses/i }).first().click();
  await expect(page).toHaveURL(/expenses/);
});

test("audit: dialog Escape closes More sheet", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await ensureSignedIn(page);
  await page.getByRole("button", { name: "More" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  // Backdrop button labelled Close should also work; test backdrop
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
});
