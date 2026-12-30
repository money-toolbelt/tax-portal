import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";
import { DEMO_LABEL, demoFiles, demoMeta } from "../src/demo";
import { checkEntities, checkFiles, checkScenario, isAmount, scenarioYears } from "../src/schemas";

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));

describe("the demo household", () => {
  test("every file under demo/ is bundled, by its data-root path", () => {
    const onDisk = walk("demo").map((f) => relative("demo", f)).sort();
    expect(Object.keys(demoFiles)).toEqual(onDisk);
    for (const p of onDisk) expect(demoFiles[p]).toBe(readFileSync(join("demo", p), "utf8"));
    expect(Object.keys(demoMeta)).toEqual(onDisk);
  });

  test("it holds a scenario and a registry, and both pass their schema checks", () => {
    expect(scenarioYears(demoFiles)).toEqual([2026]);
    expect(demoFiles["entities.json"]).toBeDefined();
    expect(checkFiles(demoFiles)).toEqual({});
  });

  test("it says it is invented, in every file that has a note", () => {
    const scenario = JSON.parse(demoFiles["estimates/2026-scenario.json"] as string);
    expect(scenario.note).toMatch(/invented/);
    const entities = JSON.parse(demoFiles["entities.json"] as string);
    for (const e of entities.entities) expect(e.name).toMatch(/\(invented\)$/);
    expect(DEMO_LABEL).toBe("Demo household (invented)");
  });

  test("its figures are round: whole hundreds", () => {
    const scenario = JSON.parse(demoFiles["estimates/2026-scenario.json"] as string);
    const amounts: string[] = [];
    const collect = (v: unknown) => {
      if (typeof v === "string" && isAmount(v)) amounts.push(v);
      else if (v && typeof v === "object") Object.values(v).forEach(collect);
    };
    collect({ ...scenario, tax_year: undefined, note: undefined });
    expect(amounts.length).toBeGreaterThan(10);
    for (const a of amounts) expect(Number(a) % 100).toBe(0);
  });
});

describe("the demo's trades", () => {
  const captures = Object.entries(demoFiles).filter(([p]) => p.startsWith("trades/"));
  const rows = captures.flatMap(([, text]) => JSON.parse(text).sources["brokerage-transaction-list/v1"].items);

  test("each capture says it is invented, under the registry entry's invented name", () => {
    expect(captures.map(([p]) => p)).toEqual(["trades/2025/schw.json", "trades/2026/fid.json", "trades/2026/schw.json"]);
    for (const [, text] of captures) expect(JSON.parse(text).note).toMatch(/only selects the engine's reader.*made up/);
    const entities = JSON.parse(demoFiles["entities.json"] as string).entities;
    expect(entities.find((e: { source_cli?: string }) => e.source_cli === "schw").name).toBe("Sample Brokerage (invented)");
    expect(entities.find((e: { source_cli?: string }) => e.source_cli === "fid").name).toBe("Example Brokerage (invented)");
  });

  test("its symbols are made up, its amounts whole thousands and its quantities whole fifties", () => {
    expect(new Set(rows.map((r: { symbol: string }) => r.symbol))).toEqual(new Set(["DEMO", "EXAMPLE", "SAMPLE"]));
    for (const r of rows) {
      expect(Math.abs(Number(r.net_amount.amount) % 1000)).toBe(0);
      expect(Math.abs(Number(r.quantity) % 50)).toBe(0);
      expect(Object.keys(r)).not.toContain("account_number");
    }
  });
});

describe("schema checks", () => {
  test("a scenario with a typo'd key, a bad amount and the wrong year is refused", () => {
    expect(
      checkScenario({ schema: "estimate-scenario/v1", tax_year: 2025, filing_status: "joint", wagez: "1", interest: "1.234" }, 2026),
    ).toEqual([
      "tax_year 2025 does not match the file's year 2026",
      'filing_status "joint" is not one of mfj, mfs, single, hoh',
      "unknown key wagez",
      'interest is not an amount: "1.234"',
    ]);
  });

  test("nested blocks are checked", () => {
    const base = { schema: "estimate-scenario/v1", filing_status: "single" };
    expect(checkScenario({ ...base, itemized: { pets: "1" } })).toEqual(["unknown key itemized.pets"]);
    expect(checkScenario({ ...base, estimated_payments: [{ date: "April", amount: "1" }] })).toEqual([
      "estimated_payments[0] needs an ISO date and an amount",
    ]);
    expect(checkScenario({ ...base, prior_year: { agi: "1" } })).toEqual(["prior_year needs total_tax (and optionally agi) as amounts"]);
    expect(checkScenario({ ...base, dependents_ctc: -1 })).toEqual(["dependents_ctc is not a count"]);
  });

  test("amounts: strings or numbers, at most cents", () => {
    for (const ok of ["0", "-4500", "12.5", "12.34", 100, 12.5]) expect(isAmount(ok)).toBe(true);
    for (const bad of ["1.234", "1,000", "$5", "", null, 1.234, Number.NaN]) expect(isAmount(bad)).toBe(false);
  });

  test("the registry needs slugs, names and kinds, each id once", () => {
    expect(
      checkEntities({
        schema: "tax-entities/v1",
        entities: [{ id: "a", name: "A", kind: "bank" }, { id: "a", name: "B", kind: "bank" }, { id: "Not A Slug", kind: "x" }],
      }),
    ).toEqual(["entities[1].id a appears twice", "entities[2].id is not a slug", "entities[2].name is missing"]);
  });

  test("files that are not JSON are named", () => {
    expect(checkFiles({ "entities.json": "{" })).toEqual({ "entities.json": ["not JSON"] });
  });
});
