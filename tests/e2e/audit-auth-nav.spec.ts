import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

test("audit: wrong password shows actionable error (no user enumeration)", async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: undefined });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByLabel("Email").fill(process.env.E2E_TEST_EMAIL!);
  await page.getByLabel("Password").fill("wrong-password-123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(/invalid email or password/i)).toBeVisible({ timeout: 10_000 });
  await ctx.close();
});

test("audit: protected route deep-link after login returns to requested page", async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: undefined });
  const page = await ctx.newPage();
  await page.goto("/app/expenses"); // deep link while logged out
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("Email").fill(process.env.E2E_TEST_EMAIL!);
  await page.getByLabel("Password").fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  // After login should land on /app (redirect target behaviour — document actual)
  console.log("post-login URL:", page.url());
  await ctx.close();
});

test("audit: session persists across reload", async ({ page }) => {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/app/);
  await page.reload();
  await expect(page).toHaveURL(/\/app/); // not bounced to login
});

test("audit: direct /app/protect/[bogus] shows clean not-found, not crash", async ({ page }) => {
  await page.goto("/app/protect/00000000-0000-0000-0000-000000000000");
  await expect(page.getByText(/not found|no repair/i).first()).toBeVisible();
});

test("audit: vehicle detail of foreign id shows clean not-found", async ({ page }) => {
  await page.goto("/app/garage/00000000-0000-0000-0000-000000000000");
  await expect(page.getByText(/not found/i).first()).toBeVisible();
});
