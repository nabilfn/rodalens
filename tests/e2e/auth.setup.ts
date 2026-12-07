import { test as setup, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

const AUTH_FILE = "test-results/.auth-state.json";

setup("authenticate", async ({ page }) => {
  const email = process.env.E2E_TEST_EMAIL;
  const password = process.env.E2E_TEST_PASSWORD;
  if (!email || !password) throw new Error("Staging test account not configured (E2E_TEST_EMAIL/PASSWORD).");
  await page.goto("/login");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
  await page.context().storageState({ path: AUTH_FILE });
});
