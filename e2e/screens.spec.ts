// Every screen of the demo household on a phone: its main figures render,
// nothing scrolls sideways, and every control is a 44 px target.

import { expect, test } from "@playwright/test";
import { expectPhoneRules } from "./checks";

// The demo household's figures (invented), as the engine computes them.
const SCREENS: { hash: string; heading: string | RegExp; figures: (string | RegExp)[] }[] = [
  { hash: "#/", heading: "Refund of about $3,340", figures: ["$20,660", "$24,000", "Jan 15, 2027"] },
  { hash: "#/income", heading: "Income", figures: ["$180,000", "$198,000", "$165,800"] },
  { hash: "#/payments", heading: "Payments", figures: ["$20,000", "$3,340"] },
  { hash: "#/gains", heading: "Gains", figures: ["$4,000", "$10,000", "$14,000"] },
  { hash: "#/deductions", heading: "Deductions", figures: ["$32,200", "$23,010"] },
  { hash: "#/year", heading: /^Tax year \d{4}$/, figures: ["Standard deduction", "Ordinary brackets"] },
  { hash: "#/sources", heading: "Sources", figures: ["entities.json", "estimates/2026-scenario.json", "Example Employer Inc. (invented)"] },
];

for (const s of SCREENS) {
  test(`${s.hash} renders its figures and keeps to the phone's rules`, async ({ page }) => {
    await page.goto(`./${s.hash}`);
    await expect(page.getByRole("heading", { name: s.heading }).first()).toBeVisible();
    for (const f of s.figures) await expect(page.getByText(f).first()).toBeVisible();
    await expect(page.getByText("Sample data")).toBeVisible();
    await expectPhoneRules(page);
  });
}

test("the bottom bar is within thumb reach and its More sheet opens the rest", async ({ page }) => {
  await page.goto("./");
  const nav = page.getByRole("navigation", { name: "Screens" }).filter({ has: page.getByRole("button", { name: "More" }) });
  const box = await nav.boundingBox();
  const height = page.viewportSize()?.height ?? 0;
  expect(box && box.y + box.height).toBeCloseTo(height, 0);
  await page.getByRole("button", { name: "More" }).click();
  const sheet = page.getByRole("dialog", { name: "More" });
  await expect(sheet).toBeVisible();
  await expectPhoneRules(page);
  await sheet.getByRole("link", { name: "Deductions" }).click();
  await expect(page.getByRole("heading", { name: "Deductions", level: 1 })).toBeVisible();
  await expect(sheet).toBeHidden();
});

test("an open detail tip stays on the screen", async ({ page }) => {
  await page.goto("./#/payments");
  await page.getByRole("button", { name: "The safe-harbor rule" }).click();
  const tip = page.locator(".infotip-pop-open");
  await expect(tip).toBeVisible();
  const box = await tip.boundingBox();
  expect(box && box.x).toBeGreaterThanOrEqual(0);
  expect(box && box.x + box.width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
  await expectPhoneRules(page);
  // Focus can move into the card (to scroll a long one) without closing it.
  await tip.focus();
  await expect(tip).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  await expect(page.getByRole("button", { name: "The safe-harbor rule" })).toBeFocused();
});

test("moving to a screen names it and puts focus on its heading", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("link", { name: /^Income/ }).first().click();
  await expect(page.getByRole("heading", { name: "Income", level: 1 })).toBeVisible();
  await expect(page).toHaveTitle("Income · Tax portal");
  // On the heading, or on main when the screen was still loading.
  const focused = await page.evaluate(() => {
    const a = document.activeElement;
    return a?.id === "main" || (a?.tagName === "H1" && !!a.closest("#main"));
  });
  expect(focused).toBe(true);
});

test("the account sheet, signed out", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Account and privacy" }).click();
  await expect(page.getByRole("dialog", { name: "Account and privacy" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();
  await expectPhoneRules(page);
});
