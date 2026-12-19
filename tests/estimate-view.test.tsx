// @vitest-environment jsdom
// The screens against the engine's tax-estimate/v1 DTO for the demo household
// (src/precomputed/demo-estimate-2026.json: invented data, as tax-engine
// computes it), and the overview's sums of it.
import { cleanup, render, screen } from "@testing-library/react";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import type { Workspace } from "../src/App";
import { demoFiles, demoMeta } from "../src/demo";
import { engineFrom, type EngineExports } from "../src/engine/engine";
import { computeEstimate } from "../src/estimate/compute";
import { headline, nextDue, paid } from "../src/estimate/summary";
import { Overview } from "../src/screens/Overview";
import { Payments } from "../src/screens/Payments";
import type { Estimate } from "../src/types";

const DTO = readFileSync("src/precomputed/demo-estimate-2026.json", "utf8");
const seen: unknown[][] = [];
const exportsWith = (estimate?: EngineExports["estimate"]): EngineExports => ({
  version: () => "0.0.0-test",
  param_years: () => [2026],
  params: () => "{}",
  ...(estimate ? { estimate } : {}),
});
const engine = engineFrom(
  exportsWith((...args) => {
    seen.push(args);
    return DTO;
  }),
);
const workspace: Workspace = { source: "demo", files: demoFiles, meta: demoMeta };
const est = JSON.parse(DTO) as Estimate;

afterEach(cleanup);

describe("computing the estimate", () => {
  test("asks the engine for the newest scenario's year, with the files as one JSON object", () => {
    const r = computeEstimate(engine, demoFiles, { demo: false });
    expect(r.kind).toBe("ok");
    const [files, year, asOf] = seen.at(-1) as [string, number, string];
    expect(JSON.parse(files)).toEqual(demoFiles);
    expect(year).toBe(2026);
    expect(asOf).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test("an engine without estimate: the demo shows the precomputed one, a Drive says not yet", () => {
    const bare = engineFrom(exportsWith());
    const demo = computeEstimate(bare, demoFiles, { demo: true });
    expect(demo.kind === "ok" && demo.precomputed).toBe(true);
    expect(computeEstimate(bare, demoFiles, { demo: false })).toEqual({ kind: "not-ready", year: 2026, engineVersion: "0.0.0-test" });
  });

  test("no scenario, no estimate", () => {
    expect(computeEstimate(engine, { "entities.json": "{}" }, { demo: true })).toEqual({ kind: "no-scenario" });
  });
});

describe("the overview's figures", () => {
  test("a refund, the payments, and the next installment after the as-of date", () => {
    expect(headline(est)).toMatchObject({ title: "Refund of about $3,340", tone: "positive" });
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

describe("the demo's precomputed estimate", () => {
  // Made by tax-engine from demo/ (src/precomputed/demo-estimate-2026.inputs.json
  // names the engine and the inputs). A changed demo file needs the estimate
  // computed again; this keeps the public demo from showing stale totals.
  test("was computed from the demo files as they are", () => {
    const meta = JSON.parse(readFileSync("src/precomputed/demo-estimate-2026.inputs.json", "utf8"));
    const files = readdirSync("demo", { recursive: true, withFileTypes: true })
      .filter((d) => d.isFile())
      .map((d) => join(d.parentPath, d.name))
      .sort();
    const now = Object.fromEntries(files.map((f) => [f, createHash("sha256").update(readFileSync(f)).digest("hex")]));
    expect(now).toEqual(meta.inputs_sha256);
    expect(est.as_of).toBe(meta.as_of);
  });
});

describe("the screens", () => {
  test("the overview shows the headline and links every drill-down", () => {
    render(<Overview estimate={{ kind: "ok", est, year: 2026, precomputed: false }} workspace={workspace} />);
    expect(screen.getByTestId("headline").textContent).toBe("Refund of about $3,340");
    for (const name of [/^Income/, /^Gains/, /^Deductions/, /^Payments/, /^Tax year/, /^Sources/]) {
      expect(screen.getByRole("link", { name })).toBeTruthy();
    }
    // The engine's warnings are shown as it wrote them.
    const first = est.warnings?.[0]?.message as string;
    expect(screen.getByText(first)).toBeTruthy();
  });

  test("the payments list the scenario's estimated payments and the installments", () => {
    render(<Payments estimate={{ kind: "ok", est, year: 2026, precomputed: false }} workspace={workspace} />);
    expect(screen.getAllByText("Estimated payment")).toHaveLength(2);
    expect(screen.getAllByText("Apr 15, 2026").length).toBeGreaterThan(0);
    expect(screen.getByRole("table", { name: "Installments" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Safe harbor" })).toBeTruthy();
  });
});
