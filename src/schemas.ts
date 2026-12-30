// Checks of the data-contract files the page bundles or shows: the
// predecessor's `estimate-scenario/v1` (docs/estimation.md there, and its
// `Scenario` struct) and `tax-entities/v1`. The engine's own parser is the
// authority; these catch a demo file or fixture that drifted from the contract
// before the engine sees it. Each returns a list of problems, empty when the
// file is fine.

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

/** Dollars and cents, as a string or a number; never a third decimal place. */
export function isAmount(v: unknown): boolean {
  if (typeof v === "number") return Number.isFinite(v) && Math.round(v * 100) === v * 100;
  return typeof v === "string" && /^-?\d+(\.\d{1,2})?$/.test(v);
}

const AMOUNTS = [
  "wages",
  "federal_withholding_ytd",
  "planned_additional_withholding",
  "additional_medicare_withheld",
  "short_term_gains",
  "long_term_gains",
  "ordinary_dividends",
  "qualified_dividends",
  "interest",
  "capital_gain_distributions",
  "tax_exempt_interest",
  "private_activity_bond_interest",
  "foreign_tax_paid",
  "backup_withholding",
  "retirement_withholding",
  "unlinked_wages",
  "social_security_wages",
  "spouse_social_security_wages",
  "unlinked_federal_withholding_ytd",
  "unlinked_additional_medicare_withheld",
  "unlinked_short_term_gains",
  "unlinked_long_term_gains",
  "unlinked_ordinary_dividends",
  "unlinked_qualified_dividends",
  "unlinked_interest",
  "schedule_e_net",
  "short_term_loss_carryforward",
  "capital_loss_carryforward",
  "long_term_loss_carryforward",
  "passive_loss_carryforward",
  "section_1231_other",
  "student_loan_interest_paid",
  "retirement_401k_contributed",
  "hsa_contributed",
  "hsa_contributed_direct",
];

/** Keys whose inner shape this page does not check (the engine does). */
const OTHER = [
  "schema",
  "tax_year",
  "filing_status",
  "note",
  "withholding_plan",
  "schedule_e",
  "businesses",
  "real_estate_professional",
  "rental_disposed",
  "rental_sale",
  "section_1231_losses",
  "has_401k",
  "hsa_coverage",
  "hsa_catch_up_holders",
  "ira",
  "itemized",
  "credits",
  "dependents_ctc",
  "prior_year",
  "estimated_payments",
  "period_income",
  "filing_split",
  "pulled",
  "sources",
  "decisions",
  "ma",
  "savings",
];

const KNOWN = new Set([...AMOUNTS, ...OTHER]);
const ITEMIZED = new Set(["medical_paid", "salt_paid", "mortgage_interest", "charitable"]);
export const FILING_STATUSES = ["mfj", "mfs", "single", "hoh"] as const;

export function checkScenario(doc: unknown, year?: number): string[] {
  const out: string[] = [];
  if (!isObject(doc)) return ["not a JSON object"];
  if (doc.schema !== "estimate-scenario/v1") out.push(`schema is ${JSON.stringify(doc.schema)}, not "estimate-scenario/v1"`);
  if (doc.tax_year !== undefined && (typeof doc.tax_year !== "number" || (year !== undefined && doc.tax_year !== year))) {
    out.push(`tax_year ${JSON.stringify(doc.tax_year)} does not match the file's year ${year}`);
  }
  if (!FILING_STATUSES.includes(doc.filing_status as (typeof FILING_STATUSES)[number])) {
    out.push(`filing_status ${JSON.stringify(doc.filing_status)} is not one of ${FILING_STATUSES.join(", ")}`);
  }
  for (const [k, v] of Object.entries(doc)) {
    if (!KNOWN.has(k)) out.push(`unknown key ${k}`);
    else if (AMOUNTS.includes(k) && !isAmount(v)) out.push(`${k} is not an amount: ${JSON.stringify(v)}`);
  }
  if (doc.itemized !== undefined) {
    if (!isObject(doc.itemized)) out.push("itemized is not an object");
    else
      for (const [k, v] of Object.entries(doc.itemized)) {
        if (!ITEMIZED.has(k)) out.push(`unknown key itemized.${k}`);
        else if (!isAmount(v)) out.push(`itemized.${k} is not an amount`);
      }
  }
  if (doc.prior_year !== undefined) {
    const p = doc.prior_year;
    if (!isObject(p) || !isAmount(p.total_tax) || (p.agi !== undefined && !isAmount(p.agi))) {
      out.push("prior_year needs total_tax (and optionally agi) as amounts");
    }
  }
  if (doc.estimated_payments !== undefined) {
    if (!Array.isArray(doc.estimated_payments)) out.push("estimated_payments is not a list");
    else
      doc.estimated_payments.forEach((p, i) => {
        if (!isObject(p) || typeof p.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(p.date) || !isAmount(p.amount)) {
          out.push(`estimated_payments[${i}] needs an ISO date and an amount`);
        }
      });
  }
  if (doc.dependents_ctc !== undefined && !(Number.isInteger(doc.dependents_ctc) && (doc.dependents_ctc as number) >= 0)) {
    out.push("dependents_ctc is not a count");
  }
  return out;
}

export function checkEntities(doc: unknown): string[] {
  const out: string[] = [];
  if (!isObject(doc)) return ["not a JSON object"];
  if (doc.schema !== "tax-entities/v1") out.push(`schema is ${JSON.stringify(doc.schema)}, not "tax-entities/v1"`);
  if (!Array.isArray(doc.entities)) return [...out, "entities is not a list"];
  const ids = new Set<string>();
  doc.entities.forEach((e, i) => {
    if (!isObject(e)) return void out.push(`entities[${i}] is not an object`);
    if (typeof e.id !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id)) out.push(`entities[${i}].id is not a slug`);
    else if (ids.has(e.id)) out.push(`entities[${i}].id ${e.id} appears twice`);
    else ids.add(e.id);
    for (const k of ["name", "kind"]) if (typeof e[k] !== "string" || !e[k]) out.push(`entities[${i}].${k} is missing`);
    if (e.expected_forms !== undefined && !(Array.isArray(e.expected_forms) && e.expected_forms.every((f) => typeof f === "string"))) {
      out.push(`entities[${i}].expected_forms is not a list of form names`);
    }
  });
  return out;
}

/** The scenario years in a data root: `estimates/<YYYY>-scenario.json`, newest first. */
export function scenarioYears(files: Record<string, string>): number[] {
  return Object.keys(files)
    .map((p) => p.match(/^estimates\/(\d{4})-scenario\.json$/)?.[1])
    .filter((y): y is string => !!y)
    .map(Number)
    .sort((a, b) => b - a);
}

/** Check every file whose schema this page knows. Path to problems; files with none are left out. */
export function checkFiles(files: Record<string, string>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [path, text] of Object.entries(files)) {
    let doc: unknown;
    try {
      doc = JSON.parse(text);
    } catch {
      out[path] = ["not JSON"];
      continue;
    }
    const year = path.match(/^estimates\/(\d{4})-scenario\.json$/)?.[1];
    const problems = year ? checkScenario(doc, Number(year)) : path === "entities.json" ? checkEntities(doc) : [];
    if (problems.length) out[path] = problems;
  }
  return out;
}
