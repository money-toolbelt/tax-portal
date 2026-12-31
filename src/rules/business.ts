// The Small business section's wording: Schedule C's line names, a
// business's subtitle, why its start-up costs deduct what they do, the rule
// behind an equipment item's deduction, and Schedule SE's notes.

import { day, dollars, num } from "../estimate/summary";
import type { BusinessAsset, Money, ScheduleCBusiness, StartupCosts } from "../types";

/** Schedule C Part II's lines, by number, as the form names them. */
const SCHEDULE_C_LINES: Record<string, string> = {
  "8": "Advertising",
  "9": "Car and truck expenses",
  "10": "Commissions and fees",
  "11": "Contract labor",
  "12": "Depletion",
  "13": "Depreciation and section 179",
  "14": "Employee benefit programs",
  "15": "Insurance",
  "16a": "Mortgage interest",
  "16b": "Other interest",
  "17": "Legal and professional services",
  "18": "Office expense",
  "19": "Pension and profit-sharing plans",
  "20a": "Rent: vehicles and equipment",
  "20b": "Rent: other business property",
  "21": "Repairs and maintenance",
  "22": "Supplies",
  "23": "Taxes and licenses",
  "24a": "Travel",
  "24b": "Deductible meals",
  "25": "Utilities",
  "26": "Wages",
  "27a": "Other expenses",
  "30": "Business use of home",
};

/** A Schedule C line's name, or the line itself for one not listed. */
export function scheduleCLine(line: string): string {
  return SCHEDULE_C_LINES[line] ?? `Line ${line}`;
}

/** A business card's subtitle: when it began, or that it has not. */
export function businessSubtitle(b: ScheduleCBusiness): string {
  if (b.status === "not_begun") return "Schedule C: not begun yet";
  return b.begin_date ? `Schedule C, began ${day(b.begin_date)}` : "Schedule C";
}

/** Why a begun business deducts what it does of its start-up costs. */
export function startupWhy(s: StartupCosts): string {
  const months = s.months_this_year ?? 0;
  return (
    `${dollars(s.pool)} spent before it began${s.began_month ? ` in ${s.began_month}` : ""}: ` +
    `${dollars(s.first_year_deduction)} deducted at once, and ${dollars(s.amortization)} of the rest ` +
    `for ${months} month${months === 1 ? "" : "s"} of the 180.`
  );
}

/** The rule to explain an equipment item's deduction with, from the rules
 *  the engine lists for it (`assets[].rules`, its own order): the one whose
 *  figure on this item is non-zero (section 179 expensing, then bonus, then
 *  MACRS: Form 4562's Parts I, II and III), else the first listed that the
 *  business applied. `applied` is the business's `rules[].id`. */
export function assetRule(a: BusinessAsset, applied: Set<string>): string | undefined {
  const listed = (a.rules ?? []).filter((id) => applied.has(id));
  const amount: Record<string, Money | undefined> = {
    sec179: a.section_179_allowed,
    bonus: a.bonus,
    "macrs.gds": a.depreciation,
  };
  return listed.find((id) => (num(amount[id]) ?? 0) > 0) ?? listed[0];
}

/** Whose Schedule SE it is, on a joint return with two. */
export function seOwner(owner: string): string {
  return owner === "spouse" ? "Spouse" : "Taxpayer";
}

/** The note for Social Security wages the scenario does not record: Schedule
 *  SE assumed $0, so the wage-base cap may be overstated. */
export function ssWagesAssumedNote(owner: string): string {
  const key = owner === "spouse" ? "spouse_social_security_wages" : "social_security_wages";
  return (
    `${seOwner(owner)}: Social Security wages were assumed to be $0. ` +
    `Enter W-2 boxes 3 and 7 (${key}) to make the wage-base cap exact.`
  );
}
