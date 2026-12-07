import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

/**
 * Mobile visual QA pass at 375px + tablet 768px. Captures screenshots for
 * review (saved outside repo in test-results). Requires staging env + setup
 * auth project.
 */
const widths = [
  { name: "mobile-375", width: 375, height: 812 },
  { name: "tablet-768", width: 768, height: 1024 },
];

const pages = ["/", "/login", "/app", "/app/garage", "/app/verify", "/app/repair", "/app/protect"];

for (const vw of widths) {
  test.describe(`visual ${vw.name}`, () => {
    test.use({ viewport: { width: vw.width, height: vw.height } });

    for (const path of pages) {
      test(`screenshot ${path}`, async ({ page }) => {
        const authed = !["/", "/login"].includes(path);
        if (authed) test.skip(!process.env.E2E_TEST_EMAIL, "staging account needed");
        await page.goto(path, { waitUntil: "networkidle" });
        await expect(page.locator("body")).toBeVisible();
        // No horizontal overflow
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(2);
        await page.screenshot({ path: `test-results/visual/${vw.name}${path.replace(/\//g, "_")}.png`, fullPage: true });
      });
    }
  });
}
