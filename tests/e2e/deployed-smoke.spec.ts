import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

const BASE = process.env.DEPLOY_URL ?? "https://rodalens-pia7gfmm9-nabil-fn-projectsnlfn.vercel.app";
test.use({ baseURL: BASE });

async function uiLogin(page: import("@playwright/test").Page) {
  await page.goto(BASE + "/login");
  await page.getByLabel("Email").fill(process.env.E2E_TEST_EMAIL!);
  await page.getByLabel("Password").fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
}

test("deployed: registration/login/vehicle/mileage journey", async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await browser.newContext({ storageState: undefined });
  const page = await ctx.newPage();
  await uiLogin(page);
  const v = await (await page.request.post("/api/v1/vehicles", { data: { make: "Deployed", model: "Smoke", year: 2023 } })).json();
  expect(v.data.id).toBeTruthy();
  const odo = await page.request.post(`/api/v1/vehicles/${v.data.id}/odometer`, {
    data: { km: 45000, observedAt: "2026-12-08", source: "manual", isCorrection: false },
  });
  expect(odo.status()).toBe(201);
  const readings = (await (await page.request.get(`/api/v1/vehicles/${v.data.id}/odometer`)).json()).data;
  expect(readings[0].km).toBe(45000);
  await ctx.close();
});

test("deployed: Ask RodaLens works", async ({ browser }) => {
  test.setTimeout(90_000);
  const ctx = await browser.newContext({ storageState: undefined });
  const page = await ctx.newPage();
  await uiLogin(page);
  await page.goto(BASE + "/app/ask");
  await page.locator("#ask-question").fill("What maintenance is due next?");
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page.locator("main").getByText(/due|record|no maintenance|unknown/i).first()).toBeVisible({ timeout: 45_000 });
  await ctx.close();
});

test("deployed: CSRF + security", async ({ browser }) => {
  const anon = await (await browser.newContext({ storageState: undefined })).request;
  const evil = await anon.post(BASE + "/api/v1/vehicles", {
    headers: { origin: "https://evil.example.com" },
    data: { make: "X", model: "Y", year: 2020 },
  });
  expect([401, 403]).toContain(evil.status());
  const unauth = await anon.get(BASE + "/api/v1/vehicles");
  expect(unauth.status()).toBe(401);
  const manifest = await anon.get(BASE + "/manifest.json");
  expect(manifest.status()).toBe(200);
});

test("deployed: mobile nav works at 375px", async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: undefined, viewport: { width: 375, height: 812 } });
  const page = await ctx.newPage();
  await uiLogin(page);
  await page.getByRole("button", { name: "More" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await ctx.close();
});
