import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

const widths = [1440, 1024, 768, 375, 320];
const routes = [
  "/", "/login",
  "/app", "/app/garage", "/app/verify", "/app/compare", "/app/ask",
  "/app/repair", "/app/maintenance", "/app/passport", "/app/expenses",
  "/app/documents", "/app/budget", "/app/settings",
];
const authedRoutes = routes.filter((r) => !["/", "/login"].includes(r));

for (const w of widths) {
  for (const r of routes) {
    test(`v11 ${w} ${r}`, async ({ page, browser }) => {
      const ctx = await browser.newContext({
        viewport: { width: w, height: 900 },
        storageState: authedRoutes.includes(r) ? "test-results/.auth-state.json" : undefined,
      });
      const p = await ctx.newPage();
      await p.goto(r, { waitUntil: "networkidle" });
      await expect(p.locator("body")).toBeVisible();
      // No horizontal overflow (explicit scroll areas excepted at 320)
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (w !== 320) expect(overflow, `overflow at ${w} ${r}`).toBeLessThanOrEqual(2);
      await p.screenshot({ path: `test-results/visual-v11/${w}${r.replace(/\//g, "_")}.png`, fullPage: false });
      await ctx.close();
    });
  }
}
