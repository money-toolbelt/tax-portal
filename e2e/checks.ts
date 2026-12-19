// What every screen must hold on a phone: nothing wider than the screen, and
// every control at least 44 px each way.

import { expect, type Page } from "@playwright/test";

export async function expectNoSidewaysScroll(page: Page) {
  const [scrollWidth, innerWidth] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(innerWidth);
}

/**
 * Every visible control: links, buttons, disclosure summaries and form
 * fields. Links inside running text (`.prose`, the citations under a tax
 * parameter) are part of a sentence, not targets of their own, and are left
 * out, as WCAG 2.5.8 leaves out inline targets.
 */
export async function expectTapTargets(page: Page) {
  const small = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("a[href], button, summary, select, input, [role=button]")) {
      if (el.closest(".prose, .sr-only, [hidden], dialog:not([open])")) continue;
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || style.visibility === "hidden") continue;
      if (r.width < 44 || r.height < 44) {
        out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
    }
    return out;
  });
  expect(small, "controls smaller than 44 px").toEqual([]);
}

export async function expectPhoneRules(page: Page) {
  await expectNoSidewaysScroll(page);
  await expectTapTargets(page);
}
