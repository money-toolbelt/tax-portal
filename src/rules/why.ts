// Why each figure is what it is, as one or two sentences built from the
// estimate. Pure functions over the engine's DTO, so each explanation is
// tested on its own; the screens only render them behind a RuleTip.

import { day, dollars, num } from "../estimate/summary";
import { fromW2 } from "../estimate/provenance";
import type {
  Estimate,
  FigureTrail,
  Money,
  RealizedBook,
  RealizedSplit,
  SocialSecurityWages,
  WageLine,
  WashSales,
} from "../types";

type PassiveLoss = NonNullable<NonNullable<Estimate["income"]>["passive"]>;

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const money = (amount: number): Money => ({ amount: String(amount) });

/** Where the wages figure came from, as one sentence, and whether it is the
 *  W-2's own (certain) figure. */
export function wagesSource(trail: FigureTrail | undefined): { fromW2: boolean; text: string } {
  if (fromW2(trail)) {
    return {
      fromW2: true,
      text: "Straight from the W-2s: box 1 and box 2 are what the return uses, so nothing here is estimated.",
    };
  }
  if (trail?.kind === "pulled") {
    return {
      fromW2: false,
      text:
        `From paystubs (${trail.provider ?? "the payroll feed"}, as of ${trail.as_of ?? "the last pull"}), projected to the year end. ` +
        "Once the W-2s arrive, their box 1 and box 2 replace these and nothing is estimated.",
    };
  }
  return {
    fromW2: false,
    text: "Entered in the scenario. The W-2s' box 1 and box 2 are what the return uses; once they are in, nothing here is estimated.",
  };
}

/** The day the year's Forms 1099-B are due to the taxpayer: February 15 of
 *  the next year (IRC § 6045(b)). */
export const due1099B = (year: number) => `${year + 1}-02-15`;

export interface StillEstimated {
  due: string;
  /** The as-of date is before the 1099-Bs are due (or not known). */
  before: boolean;
  /** What the figures are worked out from. */
  from: string;
  /** What the captured trades could not settle on their own. */
  open: string[];
}

/** What stays estimated until the 1099-Bs arrive. */
export function stillEstimated(est: Estimate): StillEstimated {
  const r = est.realized;
  const due = due1099B(est.tax_year);
  const books = (r?.books ?? []).map((b) => b.label);
  const open: string[] = [];
  const unmatched = r?.unmatched_closes ?? 0;
  if (unmatched > 0)
    open.push(`${plural(unmatched, "sale")} with no purchase found in the captured trades, so no basis yet`);
  const options = r?.unresolved_option_lots ?? 0;
  if (options > 0) open.push(`${plural(options, "option lot")} still open, whose outcome is not known yet`);
  if ((num(r?.wash_sales?.deferred_into_next_year) ?? 0) > 0) {
    open.push(`${dollars(r?.wash_sales?.deferred_into_next_year)} of loss washed by purchases early next year`);
  }
  return {
    due,
    before: (est.as_of ?? "") < due,
    from: books.length > 0 ? `the trades ${books.join(" and ")} show day by day` : "the scenario's figures",
    open,
  };
}

/** The loss a book's wash sales disallowed, across its terms. */
export function bookWashTotal(b: RealizedBook): number {
  return [b.short_term, b.long_term, b.section_1256].reduce(
    (t, x) => t + (Number.parseFloat(x?.wash_disallowed ?? "0") || 0),
    0,
  );
}

export function bookWashWhy(b: RealizedBook): string {
  return `${dollars(money(bookWashTotal(b)))} of loss on ${b.label}'s sales was disallowed because the same shares were bought within 30 days before or after the sale.`;
}

/** The year's § 1091 pass: what was disallowed, and where the loss went. */
export function washWhy(w: WashSales): string {
  const total = num(w.disallowed_total) ?? 0;
  if (total === 0) {
    return "No loss in the captured trades was followed or preceded by a purchase of the same shares within 30 days.";
  }
  const open = num(w.deferred_into_open_basis) ?? 0;
  const next = num(w.deferred_into_next_year) ?? 0;
  const lost = num(w.disallowed_by_retirement) ?? 0;
  const parts = [`${dollars(w.disallowed_total)} of loss on ${plural(w.pairs_affected ?? 0, "sale")} was disallowed.`];
  if (open > 0) {
    parts.push(
      `${dollars(w.deferred_into_open_basis)} of it is in the basis of shares still held, and comes back when they are sold.`,
    );
  }
  if (next > 0) parts.push(`${dollars(w.deferred_into_next_year)} moved into shares bought early next year.`);
  if (lost > 0) {
    parts.push(`${dollars(w.disallowed_by_retirement)} was washed by purchases in a retirement account and is lost.`);
  }
  if (open === 0 && next === 0 && lost === 0) {
    parts.push("The replacement shares were sold within the year, so the loss already counts in this year's gains.");
  }
  return parts.join(" ");
}

/** "2-for-1", or that the ratio is not known. */
export const splitRatio = (s: RealizedSplit) => (s.ratio ? `${s.ratio.new}-for-${s.ratio.old}` : "Ratio unknown");

/** The shares held after the split, when the ratio and the count before are known. */
export function splitSharesAfter(s: RealizedSplit): number | null {
  if (!s.ratio || !s.held_before || s.ratio.old === 0) return null;
  const before = Number.parseFloat(s.held_before);
  return Number.isFinite(before) ? (before * s.ratio.new) / s.ratio.old : null;
}

export function splitWhy(s: RealizedSplit): string {
  const after = splitSharesAfter(s);
  const cash = num(s.cash_in_lieu) ?? 0;
  const problems = s.problems ?? [];
  return (
    `${s.symbol}${s.from_symbol ? ` (was ${s.from_symbol})` : ""} split ${splitRatio(s)} on ${day(s.date)}` +
    (after !== null
      ? `: ${s.held_before} shares became ${after}, with the same total basis and purchase dates.`
      : ".") +
    (cash > 0 ? ` ${dollars(s.cash_in_lieu)} paid for a fractional share counts as a sale of it.` : "") +
    (s.ratio_derived ? " The ratio was worked out from the share counts." : "") +
    (problems.length > 0 ? ` Not settled: ${problems.join("; ")}.` : "")
  );
}

/** What the passive loss limit did with the year's rental result. */
export function passiveWhy(p: PassiveLoss): string {
  if (p.non_passive) {
    return "The rental is not passive (a real estate professional's), so its whole result reaches income.";
  }
  if (p.disposed) {
    return `The rental was sold this year, so ${dollars(p.released)} of suspended loss is released against all income.`;
  }
  if ((num(p.rental_net) ?? 0) < 0 || (num(p.prior_suspended) ?? 0) > 0) {
    return (
      `Income for the allowance is ${dollars(p.allowance_magi)}, so the allowance is ${dollars(p.special_allowance)}. ` +
      `${dollars(p.allowed)} reaches income this year and ${dollars(p.suspended_carryforward)} is suspended.`
    );
  }
  return "The rental made money, so the limit takes nothing; a profit is passive income that frees suspended losses.";
}

/** Whose a wage line is, in words: nothing for the household's own figures,
 *  else the scenario's name for the spouse. */
export function earnerLabel(earner: WageLine["earner"] | "spouse"): string | undefined {
  if (earner === "spouse_a") return "Spouse A";
  if (earner === "spouse_b") return "Spouse B";
  if (earner === "spouse") return "Spouse";
  return undefined;
}

/** Why an earner's Social Security wages row reads what it does. */
export function ssWagesWhy(e: SocialSecurityWages): string {
  return e.social_security_wages
    ? `${dollars(e.social_security_wages)} recorded across every W-2, as ${e.path}.`
    : `Not recorded. Enter boxes 3 and 7 of every W-2, summed, as ${e.path}; until then Schedule SE assumes them for a business owner.`;
}

/** A wage line's title: the employer the registry names for it, or what is
 *  known when none is named (never a guess). */
export function wageLineTitle(line: WageLine): string {
  if (line.employer) return line.employer;
  return line.source === "unlinked" ? "Another employer, entered by hand" : "Employer not named";
}

/** Why a wage line's figures are what they are: where they came from, in
 *  the words `wagesSource` uses for the total. */
export function wageLineWhy(line: WageLine): string {
  if (line.source === "unlinked") {
    return (
      "Entered by hand for an employer no pull reaches (the scenario's unlinked wages). " +
      "That W-2's box 1 and box 2 replace them once it arrives."
    );
  }
  const named = line.employer
    ? `${line.employer} is named because the payroll feed these came from is linked to it in entities.json. `
    : "No employer is named: the figures were not pulled from a payroll feed an entity links. ";
  return named + wagesSource(line.wages_trail).text;
}

/** The expense lines a property card lists, in Schedule E's order, as the
 *  engine names them. Rents and depreciation are shown on their own; a line
 *  the engine adds later shows under its own name after these. */
export const RENTAL_EXPENSE_LINES: [key: string, label: string][] = [
  ["insurance", "Insurance"],
  ["management", "Management fees"],
  ["mortgage_interest", "Mortgage interest"],
  ["mortgage_insurance", "Mortgage insurance"],
  ["repairs", "Repairs"],
  ["maintenance", "Cleaning and maintenance"],
  ["property_tax", "Property tax"],
  ["hoa", "HOA dues"],
  ["other", "Other"],
];

/** A property's non-zero expense lines, depreciation excepted, labelled. */
export function rentalExpenses(lines: Record<string, Money>): { key: string; label: string; amount: Money }[] {
  const known = new Map(RENTAL_EXPENSE_LINES);
  const keys = [
    ...RENTAL_EXPENSE_LINES.map(([k]) => k),
    ...Object.keys(lines)
      .filter((k) => !known.has(k) && k !== "rents" && k !== "depreciation")
      .sort(),
  ];
  return keys.flatMap((k) => {
    const amount = lines[k];
    return amount && (num(amount) ?? 0) !== 0 ? [{ key: k, label: known.get(k) ?? k.replace(/_/g, " "), amount }] : [];
  });
}

/** Names that tell cards apart: a name that repeats gets its position among
 *  the repeats (`Demo Rental (2)`), the first left as it is. */
export function distinctNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((n) => {
    const k = (seen.get(n) ?? 0) + 1;
    seen.set(n, k);
    return k === 1 ? n : `${n} (${k})`;
  });
}

/** A wage line's card name: its title, and whose it is in a split. */
export function wageLineName(line: WageLine): string {
  const earner = earnerLabel(line.earner);
  return earner ? `${wageLineTitle(line)}, ${earner}` : wageLineTitle(line);
}
