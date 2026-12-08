import { test } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });
test("before: sidebar defects", async ({ page }) => {
  await page.goto("/app", { waitUntil: "networkidle" });
  await page.screenshot({ path: "test-results/nav-before.png" });
  const states = await page.evaluate(() =>
    Array.from(document.querySelectorAll("aside a")).map((a) => ({
      label: a.textContent?.trim(),
      active: a.getAttribute("aria-current") === "page",
    })),
  );
  console.log("BEFORE:", JSON.stringify(states));
});
