import { describe, expect, test } from "vitest";
import { engineFrom, isBlock, loadEngine, today, type EngineExports } from "../src/engine/engine";

const base: EngineExports = {
  version: () => "0.0.0-test",
  param_years: () => new Uint16Array([2026, 2027]),
  params: (y) => JSON.stringify({ schema: "tax-params/v1", tax_year: y }),
};

describe("the engine seam", () => {
  test("a build without estimate says the engine is not ready", () => {
    expect(engineFrom(base).estimate({}, 2026, "2026-12-14")).toEqual({ kind: "not-ready", engineVersion: "0.0.0-test" });
  });

  test("a build with estimate gets the files as one JSON object, and its DTO back", () => {
    let seen: unknown[] = [];
    const e = engineFrom({
      ...base,
      estimate: (...args) => {
        seen = args;
        return JSON.stringify({ schema: "tax-estimate/v1", tax_year: 2026, as_of: "2026-12-14" });
      },
    });
    const files = { "estimates/2026-scenario.json": '{"schema":"estimate-scenario/v1"}' };
    expect(e.estimate(files, 2026, "2026-12-14")).toEqual({
      kind: "ok",
      estimate: { schema: "tax-estimate/v1", tax_year: 2026, as_of: "2026-12-14" },
    });
    expect(seen).toEqual([JSON.stringify(files), 2026, "2026-12-14"]);
  });

  test("the engine's error is passed on in its own words", () => {
    const e = engineFrom({
      ...base,
      estimate: () => {
        throw new Error("estimates/2026-scenario.json: unknown key `wagez`");
      },
    });
    expect(e.estimate({}, 2026, "2026-12-14")).toEqual({ kind: "error", message: "estimates/2026-scenario.json: unknown key `wagez`" });
  });

  test("an answer that is not the estimate DTO for the year asked is one clear error", () => {
    const answering = (dto: unknown) => engineFrom({ ...base, estimate: () => JSON.stringify(dto) }).estimate({}, 2026, "x");
    expect(answering({ schema: "tax-estimate/v2", tax_year: 2026, as_of: "x" })).toMatchObject({
      kind: "error",
      message: expect.stringMatching(/not a tax-estimate\/v1 estimate for 2026/),
    });
    expect(answering({ schema: "tax-estimate/v1", tax_year: 2025, as_of: "x" }).kind).toBe("error");
    expect(answering(null).kind).toBe("error");
    expect(answering([]).kind).toBe("error");
  });

  test("parameters that are not tax-params/v1 for the year are refused", () => {
    const e = engineFrom({ ...base, params: () => JSON.stringify({ schema: "tax-params/v1", tax_year: 2025 }) });
    expect(() => e.params(2026)).toThrow(/not a tax-params\/v1 file/);
  });

  test("an answer that is not JSON is an error", () => {
    expect(engineFrom({ ...base, estimate: () => "nope" }).estimate({}, 2026, "x").kind).toBe("error");
  });

  test("years come back as plain numbers", () => {
    expect(engineFrom(base).years).toEqual([2026, 2027]);
  });

  test("today is the local date", () => {
    expect(today(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

describe("the real tax-wasm (built from engine.lock)", () => {
  test("loads from inlined bytes and serves cited parameters", async () => {
    const e = await loadEngine();
    expect(e.version).toMatch(/^\d+\.\d+\.\d+/);
    expect(e.years).toContain(2026);
    for (const y of e.years) {
      const p = e.params(y);
      expect(p.schema).toBe("tax-params/v1");
      expect(p.tax_year).toBe(y);
      const blocks = Object.values(p).filter(isBlock);
      expect(blocks.length).toBeGreaterThan(10);
      for (const b of blocks) {
        expect(b.source).not.toBe("");
        expect(["confirmed", "pending"]).toContain(b.confidence);
      }
    }
  });

  test("a year with no parameters is the engine's error", async () => {
    const e = await loadEngine();
    expect(() => e.params(1999)).toThrow(/1999/);
  });
});

describe("labels", async () => {
  const { label, scalar } = await import("../src/components/Value");
  test("keys read as words, with the contract's abbreviations in capitals", () => {
    expect(label("standard_deduction")).toBe("Standard deduction");
    expect(label("medical_agi_floor")).toBe("Medical AGI floor");
    expect(label("mfj")).toBe("MFJ");
    expect(label("federal_withholding_ytd")).toBe("Federal withholding YTD");
  });
  test("string amounts get separators; numbers such as years do not", () => {
    expect(scalar("32200")).toBe("32,200");
    expect(scalar(2026)).toBe("2026");
    expect(scalar("0.10")).toBe("0.10");
    expect(scalar(null)).toBe("none");
  });
});
