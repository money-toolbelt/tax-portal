// @vitest-environment jsdom
// The screens against the engine's tax-estimate/v1 DTO for the demo household
// (demo/: invented data), computed by the tax-wasm build engine.lock pins,
// and the overview's sums of it.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, test } from "vitest";
import type { Workspace } from "../src/App";
import { DEMO_AS_OF, demoFiles, demoMeta } from "../src/demo";
import { engineFrom, loadEngine, type Engine, type EngineExports } from "../src/engine/engine";
import { computeEstimate } from "../src/estimate/compute";
import { headline, nextDue, paid } from "../src/estimate/summary";
import { Overview } from "../src/screens/Overview";
import { Payments } from "../src/screens/Payments";
import type { Estimate } from "../src/types";

const workspace: Workspace = { source: "demo", files: demoFiles, meta: demoMeta };
let engine: Engine;
let est: Estimate;

beforeAll(async () => {
  engine = await loadEngine();
  const r = computeEstimate(engine, demoFiles, { asOf: DEMO_AS_OF });
  if (r.kind !== "ok") throw new Error(`the demo did not compute: ${JSON.stringify(r)}`);
  est = r.est;
});

afterEach(cleanup);

describe("computing the estimate", () => {
  test("asks the engine for the newest scenario's year, with the files as one JSON object", () => {
    const seen: unknown[][] = [];
    const spy = engineFrom({
      version: () => "0.0.0-test",
      param_years: () => [2026],
      params: () => "{}",
      estimate: (...args) => {
        seen.push(args);
        return JSON.stringify({ schema: "tax-estimate/v1", tax_year: 2026, as_of: "2026-12-14" });
      },
    });
    expect(computeEstimate(spy, demoFiles).kind).toBe("ok");
    const [files, year, asOf] = seen.at(-1) as [string, number, string];
    expect(JSON.parse(files)).toEqual(demoFiles);
    expect(year).toBe(2026);
    expect(asOf).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test("an engine without estimate says not yet, for the demo as for a Drive", () => {
    const bare: EngineExports = { version: () => "0.0.0-test", param_years: () => [2026], params: () => "{}" };
    expect(computeEstimate(engineFrom(bare), demoFiles)).toEqual({ kind: "not-ready", year: 2026, engineVersion: "0.0.0-test" });
  });

  test("no scenario, no estimate", () => {
    expect(computeEstimate(engine, { "entities.json": "{}" })).toEqual({ kind: "no-scenario" });
  });
});

describe("the demo, computed by the engine", () => {
  test("is as of the demo's day, from its scenario", () => {
    expect(est.as_of).toBe(DEMO_AS_OF);
    expect(est.scenario_path).toBe("estimates/2026-scenario.json");
  });

  test("its trades give gains in several months, one with a wash sale, adding up to the year", () => {
    const r = est.realized!;
    const months = r.by_month!;
    expect(months.map((m) => m.month)).toEqual(Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}`));
    const sum = (k: "short_term" | "long_term" | "wash_disallowed") => months.reduce((t, m) => t + Number(m[k]), 0);
    expect(sum("short_term")).toBe(Number(r.short_term?.amount));
    expect(sum("long_term")).toBe(Number(r.long_term?.amount));
    expect(months.filter((m) => Number(m.short_term) !== 0 || Number(m.long_term) !== 0).length).toBeGreaterThanOrEqual(4);
    expect(months.some((m) => Number(m.short_term) < 0)).toBe(true);
    expect(months.filter((m) => Number(m.wash_disallowed) > 0)).toHaveLength(1);
    // The figure is the scenario's capital gains, so the engine has no divergence to warn of.
    expect(r.short_term?.amount).toBe(est.income?.capital?.short_term_gains?.amount);
    expect(r.long_term?.amount).toBe(est.income?.capital?.long_term_gains?.amount);
    expect(est.warnings?.some((w) => w.code === "realized_scenario_divergence")).toBe(false);
  });

  test("the books and symbols add up to the figure, under the registry's invented name", () => {
    const books = est.realized!.breakdown!;
    expect(books.map((b) => b.label)).toEqual(["Example Brokerage (invented)", "Sample Brokerage (invented)"]);
    for (const book of books) {
      const st = book.symbols.reduce((t, s) => t + Number(s.short_term.gain), 0);
      const lt = book.symbols.reduce((t, s) => t + Number(s.long_term.gain), 0);
      expect([st, lt]).toEqual([Number(book.short_term.gain), Number(book.long_term.gain)]);
    }
    const total = books.reduce((t, b) => t + Number(b.short_term.gain), 0);
    expect(total).toBe(Number(est.realized!.short_term?.amount));
    expect(Number(books[1]!.short_term.wash_disallowed)).toBe(1000);
  });

  test("a 2-for-1 split at the second brokerage, applied before its sale", () => {
    expect(est.realized!.splits).toMatchObject([
      { label: "Example Brokerage (invented)", symbol: "SAMPLE", date: "2026-07-01", ratio: { new: 2, old: 1 }, held_before: "100", problems: [] },
    ]);
    expect(est.realized!.unmatched_closes).toBe(0);
  });

  test("a short-term loss carried in from last year, and a rental loss the passive limit suspends", () => {
    const c = est.income!.capital!;
    expect(c.short_term_carryforward_applied?.amount).toBe("2000.00");
    expect(c.short_term_net?.amount).toBe("4000.00");
    const p = est.income!.passive!;
    expect(p.rental_net?.amount).toBe("-500.00");
    expect(p.allowed?.amount).toBe("0.00");
    expect(p.suspended_carryforward?.amount).toBe("500.00");
  });
});

describe("the overview's figures", () => {
  test("a refund, the payments, and the next installment after the as-of date", () => {
    expect(headline(est)).toMatchObject({ title: "Refund of about $1,368", tone: "positive" });
    expect(paid(est)?.amount).toBe("24000.00");
    expect(nextDue(est)).toMatchObject({ kind: "installment", due: "2027-01-15", pay: 0, index: 4, of: 4 });
    expect(nextDue({ ...est, as_of: "2027-02-01" })).toEqual({ kind: "none" });
    const noSchedule = { ...est, safe_harbor: { ...est.safe_harbor, schedule: [] } } as Estimate;
    expect(nextDue(noSchedule)).toEqual({ kind: "unknown" });
  });

  test("paid is set against the total tax net of refundable credits, so the two differ by the balance", () => {
    const p = est.payments!;
    const credit = { ...est, payments: { ...p, refundable_credits: { amount: "500.00" }, total_with_refundable_credits: { amount: "24500.00" } } } as Estimate;
    expect(paid(credit)?.amount).toBe("24000.00");
  });

  test("an amount owed reads as one, in the attention tone", () => {
    const owed = { ...est, balance: { kind: "due", amount: { amount: "1200.00" } } };
    expect(headline(owed)).toMatchObject({ title: "About $1,200 to pay", tone: "attention" });
  });
});

describe("the screens", () => {
  test("the overview shows the headline and links every drill-down", () => {
    render(<Overview estimate={{ kind: "ok", est, year: 2026 }} workspace={workspace} />);
    expect(screen.getByTestId("headline").textContent).toBe("Refund of about $1,368");
    for (const name of [/^Income/, /^Wages/, /^Trading/, /^Deductions/, /^Payments/, /^Tax year/, /^Sources/]) {
      expect(screen.getByRole("link", { name })).toBeTruthy();
    }
    // The engine's warnings are shown as it wrote them.
    const first = est.warnings?.[0]?.message as string;
    expect(screen.getByText(first)).toBeTruthy();
  });

  test("the payments list the scenario's estimated payments and the installments", () => {
    render(<Payments estimate={{ kind: "ok", est, year: 2026 }} workspace={workspace} />);
    expect(screen.getAllByText("Estimated payment")).toHaveLength(2);
    expect(screen.getAllByText("Apr 15, 2026").length).toBeGreaterThan(0);
    expect(screen.getByRole("table", { name: "Installments" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Safe harbor" })).toBeTruthy();
  });
});
