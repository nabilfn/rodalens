import { test } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });
test("before: garage page dual active", async ({ page }) => {
  await page.goto("/app/garage", { waitUntil: "networkidle" });
  await page.screenshot({ path: "test-results/nav-before-garage.png" });
  const states = await page.evaluate(() =>
    Array.from(document.querySelectorAll("aside a")).filter(a => a.getAttribute("aria-current") === "page").map(a => a.textContent?.trim()),
  );
  console.log("ACTIVE ON /app/garage:", JSON.stringify(states));
});
