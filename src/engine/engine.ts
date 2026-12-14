// The one seam between the views and tax-engine: the predecessor's `call()`.
// Views ask this module for DTOs and never touch tax-wasm themselves.

import type { Estimate } from "../types";

/** What tax-wasm exports, as this page uses it. `estimate` is not in every build. */
export interface EngineExports {
  version(): string;
  param_years(): Uint16Array | number[];
  params(year: number): string;
  estimate?: (filesJson: string, taxYear: number, asOf: string) => string;
}

/** One block of a parameter file: a value with its citation. */
export interface ParamBlock {
  source: string;
  confidence: "confirmed" | "pending" | string;
  note?: string;
  value: unknown;
}

/** A `tax-params/v1` file. */
export interface ParamsFile {
  schema: string;
  tax_year: number;
  note?: string;
  [key: string]: unknown;
}

export type EstimateResult =
  | { kind: "ok"; estimate: Estimate }
  /** This build of the engine has no estimate yet. */
  | { kind: "not-ready"; engineVersion: string }
  /** The engine refused the inputs or failed; `message` is its words. */
  | { kind: "error"; message: string };

export interface Engine {
  version: string;
  years: number[];
  params(year: number): ParamsFile;
  estimate(files: Record<string, string>, year: number, asOf: string): EstimateResult;
}

export const isBlock = (v: unknown): v is ParamBlock =>
  typeof v === "object" && v !== null && "value" in v && "source" in v;

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function engineFrom(mod: EngineExports): Engine {
  const version = mod.version();
  return {
    version,
    years: [...mod.param_years()].map(Number),
    params: (year) => JSON.parse(mod.params(year)) as ParamsFile,
    estimate(files, year, asOf) {
      if (typeof mod.estimate !== "function") return { kind: "not-ready", engineVersion: version };
      let out: string;
      try {
        out = mod.estimate(JSON.stringify(files), year, asOf);
      } catch (e) {
        return { kind: "error", message: message(e) };
      }
      try {
        return { kind: "ok", estimate: JSON.parse(out) as Estimate };
      } catch {
        return { kind: "error", message: "The engine's answer is not JSON." };
      }
    },
  };
}

let loading: Promise<Engine> | null = null;

/** The engine, loaded once, on first use. */
export function loadEngine(): Promise<Engine> {
  loading ??= import("./wasm").then(async ({ instantiate }) => engineFrom((await instantiate()) as EngineExports));
  return loading;
}

/** Today in the page's time zone, as an ISO date: the estimate's as-of. */
export function today(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}
