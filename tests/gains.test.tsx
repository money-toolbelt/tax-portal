// @vitest-environment jsdom
// The Gains screen against the engine's realized block: the chart by month,
// the sales by book and symbol, and the states for an older engine, a year
// with no trades captured and a year with no sales.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { DEMO_AS_OF, demoFiles } from "../src/demo";
import { loadEngine } from "../src/engine/engine";
import { computeEstimate } from "../src/estimate/compute";
import { monthWords } from "../src/charts/Months";
import { Gains, monthPoints } from "../src/screens/Gains";
import type { Estimate } from "../src/types";

function viewport(width: number) {
  vi.stubGlobal("matchMedia", (q: string) => {
    const min = /min-width:\s*(\d+)px/.exec(q);
    return { matches: min ? width >= Number(min[1]) : false, media: q, addEventListener: () => {}, removeEventListener: () => {} };
  });
}

let est: Estimate;
beforeAll(async () => {
  const r = computeEstimate(await loadEngine(), demoFiles, { asOf: DEMO_AS_OF });
  if (r.kind !== "ok") throw new Error("the demo did not compute");
  est = r.est;
});
beforeEach(() => viewport(390));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const show = (e: Estimate) => render(<Gains estimate={{ kind: "ok", est: e, year: 2026 }} />);
const zeroMonths = () =>
  Array.from({ length: 12 }, (_, i) => ({ month: `2026-${String(i + 1).padStart(2, "0")}`, short_term: "0.00", long_term: "0.00", wash_disallowed: "0.00" }));

describe("gains by month", () => {
  test("each month is a button that says its figures, and a tap opens its tooltip", () => {
    show(est);
    const chart = screen.getByRole("figure", { name: "Realized gains by month, 2026" });
    const months = within(chart).getAllByRole("button");
    expect(months).toHaveLength(12);
    const may = within(chart).getByRole("button", { name: /^May 2026:/ });
    expect(may.getAttribute("aria-label")).toBe("May 2026: short-term $0, long-term $0, $1,000 of loss disallowed as a wash sale");
    expect(within(chart).getByRole("button", { name: /^November 2026:/ }).getAttribute("aria-label")).toMatch(/short-term −\$1,000/);
    fireEvent.click(within(chart).getByRole("button", { name: /^March 2026:/ }));
    const tip = chart.querySelector(".chart-tip") as HTMLElement;
    expect(tip.textContent).toBe("March 2026Short-term $0Long-term $6,000");
    fireEvent.keyDown(within(chart).getByRole("button", { name: /^March 2026:/ }), { key: "Escape" });
    expect(chart.querySelector(".chart-tip")).toBeNull();
    expect(within(chart).getByText("Wash sale")).toBeTruthy();
  });

  test("months after the as-of date are marked as still to come", () => {
    const p = monthPoints(est.realized!.by_month!, "2026-09-30");
    expect(p.map((m) => m.future)).toEqual([...Array(9).fill(false), true, true, true]);
    expect(p[0]).toMatchObject({ label: "Jan", name: "January 2026" });
    expect(monthWords(p[11]!)).toBe("December 2026: short-term $0, long-term $0, after the as-of date");
    show({ ...est, as_of: "2026-09-30" });
    const chart = screen.getByRole("figure", { name: "Realized gains by month, 2026" });
    expect(within(chart).getByText("After the as-of date")).toBeTruthy();
    expect(chart.querySelectorAll(".chart-zero-future")).toHaveLength(3);
  });

  test("an engine without by_month: the year by holding period, and a note saying why", () => {
    const older = { ...est.realized };
    delete older.by_month;
    delete older.breakdown;
    show({ ...est, realized: older });
    expect(screen.getByTestId("months-missing").textContent).toMatch(/^Not split by month/);
    expect(screen.getByRole("figure", { name: "Net gains by holding period" })).toBeTruthy();
    expect(screen.queryByRole("figure", { name: /by month/ })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Sales by account and symbol" })).toBeNull();
  });

  test("no trades captured: the scenario's figures, and a note saying where months come from", () => {
    show({ ...est, realized: undefined });
    expect(screen.getByTestId("months-none").textContent).toMatch(/^No trades captured for 2026/);
    expect(screen.getByRole("figure", { name: "Net gains by holding period" })).toBeTruthy();
  });

  test("a year with no sales: its own state, and no sales table", () => {
    show({ ...est, realized: { ...est.realized, by_month: zeroMonths(), breakdown: [] } });
    expect(screen.getByTestId("months-zero").textContent).toMatch(/^No sales in 2026 so far/);
    expect(screen.queryByRole("figure", { name: /by month/ })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Sales by account and symbol" })).toBeNull();
  });
});

test("months that net to zero but hold sales still draw the chart, not the no-sales state", () => {
  show({ ...est, realized: { ...est.realized, by_month: zeroMonths() } });
  expect(screen.queryByTestId("months-zero")).toBeNull();
  expect(screen.getByRole("figure", { name: "Realized gains by month, 2026" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Sales by account and symbol" })).toBeTruthy();
});

describe("sales by book and symbol", () => {
  test("on a phone, a stacked row per symbol and term, and the book's totals", () => {
    show(est);
    const list = screen.getByRole("list", { name: "Sales at Sample Brokerage (invented)" });
    const items = within(list).getAllByRole("listitem");
    expect(items.map((i) => i.querySelector(".sales-item-head")?.textContent)).toEqual([
      "DEMOShort-term",
      "EXAMPLEShort-term",
      "SAMPLELong-term",
      "All symbolsShort-term",
      "All symbolsLong-term",
    ]);
    expect(items[0]!.querySelector("dl")?.textContent).toBe("Proceeds$17,000Basis$16,000Gain$2,000Disallowed$1,000Deferred$1,000");
    expect(items[1]!.querySelector("dl")?.textContent).toBe("Proceeds$13,000Basis$11,000Gain$2,000Disallowed—NoneDeferred—None");
  });

  test("from 900 px, one table with the five columns", () => {
    viewport(1280);
    show(est);
    const table = screen.getByRole("table", { name: "Sales at Sample Brokerage (invented)" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "Symbol",
      "Term",
      "Proceeds",
      "Basis",
      "Gain",
      "Disallowed",
      "Deferred",
    ]);
    expect(within(table).getByRole("row", { name: /^SAMPLE/ }).textContent).toBe("SAMPLELong-term$20,000$10,000$10,000—None—None");
  });

  test("§ 1256 sales show as their own term, with the 60/40 split", () => {
    const s = { proceeds: "5000", cost_basis: "4000", gain: "1000", wash_disallowed: "0", loss_deferred: "0" };
    const z = { proceeds: "0", cost_basis: "0", gain: "0", wash_disallowed: "0", loss_deferred: "0" };
    const index = { short_term: z, long_term: z, section_1256: { ...s, short_term_gain: "400", long_term_gain: "600" } };
    const book = { book: "b", label: "Example Futures (invented)", ...index, symbols: [{ symbol: "IDX", ...index }] };
    show({ ...est, realized: { ...est.realized, breakdown: [book] } });
    const item = within(screen.getByRole("list", { name: "Sales at Example Futures (invented)" })).getByRole("listitem");
    expect(item.querySelector(".sales-item-head")?.textContent).toBe("IDX§ 1256, 60/40 · $600 long, $400 short");
  });
});
