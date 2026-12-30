// The scenario paths the income sections show figure trails for, in one
// place: a renamed scenario field changes here and nowhere else.

import type { FigureTrail } from "../types";

export const PATHS = {
  wages: "wages",
  withholdingYtd: "federal_withholding_ytd",
  plannedWithholding: "planned_additional_withholding",
  shortTermGains: "short_term_gains",
  longTermGains: "long_term_gains",
  shortTermLossIn: "short_term_loss_carryforward",
  longTermLossIn: "long_term_loss_carryforward",
  passiveLossIn: "passive_loss_carryforward",
} as const;

/** The rental worksheets' paths with a trail (`schedule_e.0.rents`,
 *  `schedule_e.0.assets.1.basis`), and of them the ones behind depreciation:
 *  the worksheet's own figure or the assets it is worked out from. */
export function rentalPaths(provenance: Record<string, FigureTrail> | undefined): {
  all: string[];
  depreciation: string[];
} {
  const all = Object.keys(provenance ?? {}).filter((p) => /^schedule_e\.\d+\./.test(p));
  const depreciation = all.filter((p) => /^schedule_e\.\d+\.(depreciation$|assets\.)/.test(p));
  return { all, depreciation };
}
