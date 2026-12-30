// A drill-down sheet's close button sits at its top right. As the sheet
// scrolls, rows pass by it: no shown figure may sit beneath the button. The
// part of a figure scrolled behind the sheet's opaque top bar is not shown.

import { expect, test, type Page } from "@playwright/test";

type Box = { x: number; y: number; width: number; height: number };
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The shown part of each figure (a money amount) in the open sheet: below
 *  the sheet's top bar, which covers what scrolls behind it. */
async function figureBoxes(page: Page): Promise<{ text: string; box: Box }[]> {
  return page.locator("dialog[open]").evaluate((d) => {
    const out: { text: string; box: Box }[] = [];
    const head = d.querySelector(".sheet-head")?.getBoundingClientRect();
    const top = head ? head.bottom : -Infinity;
    const walk = document.createTreeWalker(d, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const text = (n.textContent ?? "").trim();
      if (!/^[-−]?\$[\d,]/.test(text)) continue;
      const el = n.parentElement;
      if (!el || el.closest("button.icon-btn") || el.closest("[hidden]")) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      const b = r.getBoundingClientRect();
      const s = getComputedStyle(el);
      if (!b.width || !b.height || s.visibility === "hidden" || s.opacity === "0") continue;
      const y = Math.max(b.y, top);
      if (y >= b.bottom) continue;
      out.push({ text, box: { x: b.x, y, width: b.width, height: b.bottom - y } });
    }
    return out;
  });
}

const DRILLS = ["Wages", "Trading", "Small business", "Rental", "Deductions", "Tax year"];

for (const name of DRILLS) {
  test(`${name}: no figure passes under the sheet's close button`, async ({ page }) => {
    await page.goto("./#/more");
    await page.getByRole("link", { name: new RegExp(`^${name}`) }).first().click();
    const sheet = page.getByRole("dialog", { name });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("heading", { name, level: 1 })).toBeVisible();
    const close = sheet.getByRole("button", { name: "Close" });
    const height = await sheet.evaluate((d) => d.scrollHeight - d.clientHeight);
    // Every 24 px of scroll, from the top to the bottom.
    for (let y = 0; y <= height + 24; y += 24) {
      await sheet.evaluate((d, top) => (d.scrollTop = top), y);
      const button = await close.boundingBox();
      expect(button).not.toBeNull();
      for (const f of await figureBoxes(page)) {
        expect(overlaps(button!, f.box), `${f.text} under the close button at scroll ${y}`).toBe(false);
      }
    }
  });
}
