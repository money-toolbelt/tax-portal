// Every screen of the demo household on a phone: its main figures render,
// nothing scrolls sideways, and every control is a 44 px target.

import { expect, test } from "@playwright/test";
import { expectNoSidewaysScroll, expectPhoneRules } from "./checks";

// The demo household's figures (invented), as the engine computes them.
const SCREENS: { hash: string; heading: string | RegExp; figures: (string | RegExp)[] }[] = [
  { hash: "#/", heading: "Refund of about $1,368", figures: ["$22,632", "$24,000", "Jan 15", "Paid against required"] },
  { hash: "#/income", heading: "Income", figures: ["$180,000", "$204,923", "$171,339", "Where your taxable income sits"] },
  { hash: "#/payments", heading: "Payments", figures: ["$20,000", "$1,368"] },
  { hash: "#/wages", heading: "Wages", figures: ["$180,000", "$22,000", "Example Employer Inc. (invented)", "Pay and withholding"] },
  { hash: "#/gains", heading: "Trading", figures: ["Estimated until the 1099-Bs arrive", "$4,000", "$10,000", "$14,000", "Gains by month", "By brokerage", "SAMPLE, 2-for-1", "Sales by account and symbol", "$17,000"] },
  { hash: "#/business", heading: "Small business", figures: ["$7,300", "Demo Design Studio (invented)", "Not begun yet."] },
  { hash: "#/rental", heading: "Rental", figures: ["-$500", "Passive loss limit", "Suspended, carried to next year"] },
  { hash: "#/deductions", heading: "Deductions", figures: ["$32,200", "$22,975"] },
  { hash: "#/year", heading: /^Tax year \d{4}$/, figures: ["Standard deduction", "Ordinary brackets"] },
  { hash: "#/sources", heading: "Sources", figures: ["entities.json", "estimates/2026-scenario.json", "Example Employer Inc. (invented)"] },
  { hash: "#/documents", heading: "Documents", figures: ["7 documents", "W-2 Example Employer.pdf", "Sample Brokerage (invented) · 1099", "Inbox"] },
];

for (const s of SCREENS) {
  test(`${s.hash} renders its figures and keeps to the phone's rules`, async ({ page }) => {
    await page.goto(`./${s.hash}`);
    await expect(page.getByRole("heading", { name: s.heading }).first()).toBeVisible();
    // A rule's tip repeats figures while closed and hidden: only shown text counts.
    for (const f of s.figures) await expect(page.getByText(f).filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByText("Sample data")).toBeVisible();
    await expectPhoneRules(page);
  });
}

test("the tab bar is within thumb reach, and a drill-down slides up as a sheet over the tab", async ({ page }) => {
  await page.goto("./");
  // The engine has computed the estimate, so the sheet's heading is the one that stays.
  await expect(page.getByTestId("headline")).toBeVisible();
  const tabs = page.getByRole("navigation", { name: "Tabs" });
  const box = await tabs.boundingBox();
  const height = page.viewportSize()?.height ?? 0;
  expect(box && box.y + box.height).toBeCloseTo(height, 0);
  await tabs.getByRole("link", { name: "More" }).click();
  await expect(page.getByRole("heading", { name: "More", level: 1 })).toBeVisible();
  // From the keyboard, so the link holds focus as it would for a keyboard
  // or screen-reader user (Safari does not focus a tapped link).
  await page.getByRole("link", { name: /^Deductions/ }).focus();
  await page.keyboard.press("Enter");
  const sheet = page.getByRole("dialog", { name: "Deductions" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("heading", { name: "Deductions", level: 1 })).toBeFocused();
  await expect(page).toHaveTitle("Deductions · Tax portal");
  await expectPhoneRules(page);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/#\/more$/);
  await expect(tabs.getByRole("link", { name: "More" })).toHaveAttribute("aria-current", "page");
  // Focus is back on the link that opened it, and Back does not reopen it.
  await expect(page.getByRole("link", { name: /^Deductions/ })).toBeFocused();
  await page.goBack();
  await expect(page).toHaveURL(/\/tax-portal\/(#\/)?$/);
  await expect(page.getByRole("dialog")).toBeHidden();
});

test.describe("on a wide screen", () => {
  test.use({ viewport: { width: 1280, height: 860 }, isMobile: false, hasTouch: false });

  test("the list beside the page moves between drill-downs, each a page of its own", async ({ page }) => {
    await page.goto("./");
    // The engine has loaded, so each screen has its heading when it opens.
    await expect(page.getByTestId("headline")).toBeVisible();
    const side = page.getByRole("navigation", { name: "Screens" });
    await side.getByRole("link", { name: "Trading" }).click();
    await expect(page.locator("#main").getByRole("heading", { name: "Trading", level: 1 })).toBeFocused();
    await side.getByRole("link", { name: "Deductions" }).click();
    await expect(page.locator("#main").getByRole("heading", { name: "Deductions", level: 1 })).toBeFocused();
    await expect(side.getByRole("link", { name: "Deductions" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.goBack();
    await expect(page.locator("#main").getByRole("heading", { name: "Trading", level: 1 })).toBeVisible();
  });

  test("the gains chart is one row of twelve months, and the sales are a table", async ({ page }) => {
    await page.goto("./#/gains");
    const chart = page.getByRole("figure", { name: "Realized gains by month, 2026" });
    await expect(chart.locator("svg")).toHaveCount(1);
    await chart.getByRole("button", { name: /^October 2026:/ }).hover();
    await expect(chart.locator(".chart-tip")).toContainText("Short-term $2,000");
    const table = page.getByRole("table", { name: "Sales at Sample Brokerage (invented)" });
    await expect(table.getByRole("row")).toHaveCount(6);
    await expectNoSidewaysScroll(page);
  });
});

test("a chart point shows its figures when tapped", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /^Jun 15, 2026: paid/ }).click();
  const tip = page.locator(".chart-tip");
  await expect(tip).toContainText("Paid $13,000");
  await expect(tip).toContainText("Required $10,184");
  const box = await tip.boundingBox();
  expect(box && box.x).toBeGreaterThanOrEqual(0);
  expect(box && box.x + box.width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
});

test("the gains chart draws every month, and a tap on one opens its figures", async ({ page }) => {
  await page.goto("./#/gains");
  const chart = page.getByRole("figure", { name: "Realized gains by month, 2026" });
  await expect(chart).toBeVisible();
  await expect(chart.locator("svg")).toHaveCount(2);
  await expect(chart.locator(".bar-short, .bar-long")).toHaveCount(6);
  await expect(chart.locator(".mark-wash")).toHaveCount(1);
  await expect(chart.getByRole("button")).toHaveCount(12);
  const width = page.viewportSize()?.width ?? 0;
  for (const name of [/^March 2026:/, /^May 2026:/, /^December 2026:/]) {
    await chart.getByRole("button", { name }).tap();
    const tip = chart.locator(".chart-tip");
    await expect(tip).toBeVisible();
    const box = await tip.boundingBox();
    expect(box && box.x).toBeGreaterThanOrEqual(0);
    expect(box && box.x + box.width).toBeLessThanOrEqual(width);
  }
  await chart.getByRole("button", { name: /^May 2026:/ }).tap();
  await expect(chart.locator(".chart-tip")).toContainText("Wash sale: $1,000 disallowed");
  await chart.getByRole("button", { name: /^March 2026:/ }).tap();
  await expect(chart.locator(".chart-tip")).toContainText("Long-term $6,000");
  await expectPhoneRules(page);
  await expect(page.getByRole("list", { name: "Sales at Sample Brokerage (invented)" }).getByRole("listitem")).toHaveCount(5);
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
  await page.getByRole("navigation", { name: "Tabs" }).getByRole("link", { name: "Income" }).click();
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

test("the demo's documents are current, grouped by year, and open nothing", async ({ page }) => {
  await page.goto("./#/documents");
  const sheet = page.getByRole("dialog", { name: "Documents" });
  await expect(sheet.getByRole("heading", { name: "2026" })).toBeVisible();
  await expect(sheet.getByText("current until Dec 20, 2026")).toBeVisible();
  await expect(sheet.locator("[data-reason]")).toHaveCount(0);
  // Invented documents are rows, not links to Drive.
  await expect(sheet.locator('a[href*="drive.google.com"]')).toHaveCount(0);
  const years = await sheet.locator(".doc-group h2").allInnerTexts();
  expect(years.map((t) => t.split(" ")[0])).toEqual(["2026", "2025", "Inbox"]);
  await expectPhoneRules(page);
});

test("each kind of income opens from the Income tab, and a rule's tip says what it is, why and where it is written", async ({ page }) => {
  await page.goto("./#/income");
  const kinds = page.getByRole("list", { name: "Kinds of income" });
  await expect(kinds.getByRole("link")).toHaveCount(4);
  await kinds.getByRole("link", { name: /^Trading/ }).click();
  const sheet = page.getByRole("dialog", { name: "Trading" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "About Wash sales" }).first().click();
  const tip = page.locator(".infotip-pop-open");
  await expect(tip).toContainText("What it is");
  await expect(tip).toContainText("This figure");
  await expect(tip.getByRole("link", { name: "IRC § 1091" })).toHaveAttribute("href", "https://www.law.cornell.edu/uscode/text/26/1091");
  const box = await tip.boundingBox();
  expect(box && box.x).toBeGreaterThanOrEqual(0);
  expect(box && box.x + box.width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
  await expectPhoneRules(page);
});

test("wages show each W-2 line and rental each property's Schedule E, each with its rule", async ({ page }) => {
  await page.goto("./#/wages");
  const wages = page.getByRole("dialog", { name: "Wages" });
  await expect(wages).toBeVisible();
  const lines = wages.getByTestId("wage-line");
  await expect(lines).toHaveCount(2);
  await expect(lines.first()).toHaveAttribute("aria-label", "Box 1 and box 2, Example Employer Inc. (invented)");
  await lines.first().getByRole("button", { name: "About Wages (W-2 box 1), Example Employer Inc. (invented)" }).click();
  await expect(page.locator(".infotip-pop-open")).toContainText("is named because the payroll feed");
  await expectPhoneRules(page);
  await expect(wages.getByTestId("ss-wages")).toContainText("$180,000");

  await page.goto("./#/rental");
  const rental = page.getByRole("dialog", { name: "Rental" });
  await expect(rental).toBeVisible();
  const card = rental.getByTestId("rental-property");
  await expect(card).toHaveAttribute("aria-label", "Schedule E, Demo Rental Home (invented)");
  await expect(card).toContainText("Rents received");
  await card.getByRole("button", { name: "About Rental depreciation, Demo Rental Home (invented)" }).click();
  await expect(page.locator(".infotip-pop-open")).toContainText("entered in the worksheet");
  await expectPhoneRules(page);
});

test("small business shows the begun business's Schedule C and the one not begun yet", async ({ page }) => {
  await page.goto("./#/business");
  const business = page.getByRole("dialog", { name: "Small business" });
  await expect(business).toBeVisible();
  const cards = business.getByTestId("business");
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toHaveAttribute("aria-label", "Schedule C, Demo Design Studio (invented)");
  await expect(cards.first()).toContainText("$7,300");
  await expect(business.getByRole("list", { name: "Self-employment tax, Demo Design Studio (invented)" })).toContainText(
    "$754",
  );
  await expect(business.getByRole("list", { name: "QBI deduction" })).toContainText("$1,385");
  await expect(business.getByTestId("business-not-begun")).toContainText("$1,200 of start-up costs carry to the year it begins");
  await cards
    .first()
    .getByRole("button", { name: "About Schedule C: profit or loss from a business, Demo Design Studio (invented)" })
    .click();
  const tip = page.locator(".infotip-pop-open");
  await expect(tip).toContainText("Instructions for Schedule C");
  await expect(tip.getByRole("link").first()).toHaveAttribute("href", /^https:\/\//);
  await expectPhoneRules(page);
});
