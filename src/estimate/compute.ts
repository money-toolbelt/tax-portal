// The year's estimate for a set of data-root files: the newest scenario's
// year, computed by the engine. The demo household is computed the same way.

import { today, type Engine } from "../engine/engine";
import { checkFiles, scenarioYears } from "../schemas";
import type { Estimate } from "../types";

export type EstimateState =
  | { kind: "ok"; est: Estimate; year: number }
  /** The data root holds no estimates/<year>-scenario.json. */
  | { kind: "no-scenario" }
  /** This build's engine has no estimate export. */
  | { kind: "not-ready"; year: number; engineVersion: string }
  | { kind: "error"; year: number; message: string };

export interface Scenario {
  path: string;
  /** The parsed file, or null when it is not JSON. */
  value: unknown;
  /** Where it does not match its schema. */
  problems: string[];
}

/** The newest scenario in the files, as read. */
export function scenarioIn(files: Record<string, string>): Scenario | null {
  const year = scenarioYears(files)[0];
  if (year === undefined) return null;
  const path = `estimates/${year}-scenario.json`;
  const text = files[path] as string;
  let value: unknown = null;
  try {
    value = JSON.parse(text);
  } catch {
    // checkFiles says so.
  }
  return { path, value, problems: checkFiles({ [path]: text })[path] ?? [] };
}

export function computeEstimate(
  engine: Engine,
  files: Record<string, string>,
  opts: { asOf?: string } = {},
): EstimateState {
  const year = scenarioYears(files)[0];
  if (year === undefined) return { kind: "no-scenario" };
  const result = engine.estimate(files, year, opts.asOf ?? today());
  if (result.kind === "ok") return { kind: "ok", est: result.estimate, year };
  if (result.kind === "not-ready") return { kind: "not-ready", year, engineVersion: result.engineVersion };
  return { kind: "error", year, message: result.message };
}
