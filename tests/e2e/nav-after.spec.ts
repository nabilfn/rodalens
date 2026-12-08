import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

const routes = ["/app", "/app/garage", "/app/verify", "/app/compare", "/app/ask",
  "/app/repair", "/app/maintenance", "/app/passport", "/app/expenses",
  "/app/documents", "/app/budget", "/app/settings"];

for (const r of routes) {
  test(`nav-after: exactly one active item on ${r}`, async ({ page }) => {
    await page.goto(r, { waitUntil: "networkidle" });
    const active = await page.evaluate(() =>
      Array.from(document.querySelectorAll("aside a")).filter((a) => a.getAttribute("aria-current") === "page").map((a) => a.textContent?.trim()),
    );
    expect(active.length, `on ${r}: ${JSON.stringify(active)}`).toBe(1);
    // screenshot for the register
    await page.screenshot({ path: `test-results/nav-after/${r.replace(/\//g, "_")}.png` });
  });
}

test("nav-after: nested route keeps its own section active", async ({ page }) => {
  await page.goto("/app/garage", { waitUntil: "networkidle" });
  const active = await page.evaluate(() =>
    Array.from(document.querySelectorAll("aside a")).filter((a) => a.getAttribute("aria-current") === "page").map((a) => a.textContent?.trim()),
  );
  expect(active).toEqual(["My Garage"]);
});
