import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });

async function ensureSignedIn(page: import("@playwright/test").Page) {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
}

test("audit: every image has alt, inputs have labels, buttons have accessible names", async ({ page }) => {
  await ensureSignedIn(page);
  await page.goto("/app/garage");
  const imgs = await page.locator("img:not([alt])").count();
  expect(imgs, "images without alt").toBe(0);
  const unlabeledInputs = await page.evaluate(() =>
    Array.from(document.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea")).filter((el) => {
      const id = (el as HTMLInputElement).id;
      const hasLabel = id && document.querySelector(`label[for="${id}"]`);
      const wrapped = el.closest("label");
      const aria = el.getAttribute("aria-label") || el.getAttribute("aria-labelledby");
      return !hasLabel && !wrapped && !aria;
    }).length,
  );
  expect(unlabeledInputs, "unlabelled inputs").toBe(0);
  const unnamedButtons = await page.evaluate(() =>
    Array.from(document.querySelectorAll("button")).filter((b) => !b.textContent?.trim() && !b.getAttribute("aria-label")).length,
  );
  expect(unnamedButtons, "buttons without accessible names").toBe(0);
});

test("audit: keyboard-only navigation reaches primary actions", async ({ page }) => {
  await ensureSignedIn(page);
  await page.goto("/app/garage");
  // Tab from body: focus must be visible and land on interactive elements
  await page.keyboard.press("Tab");
  const focused = await page.evaluate(() => document.activeElement?.tagName);
  expect(["A", "BUTTON", "SELECT", "INPUT"]).toContain(focused);
  // Tab through 30 stops without trapping
  let last = "";
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    const cur = await page.evaluate(() => document.activeElement?.tagName + ":" + (document.activeElement as HTMLElement)?.textContent?.slice(0, 15));
    if (cur === last) { expect(cur, "keyboard trap detected").toBe("SHOULD-NOT-MATCH"); }
    last = cur;
  }
});

test("audit: colour-only status is accompanied by text everywhere", async ({ page }) => {
  await ensureSignedIn(page);
  await page.goto("/app/maintenance");
  const chips = await page.locator('[class*="rounded-chip"]').allTextContents();
  // Each status chip must carry a text label, not only colour
  expect(chips.every((c) => c.trim().length > 0)).toBe(true);
});
