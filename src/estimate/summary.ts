// What the overview says first, worked out from the engine's tax-estimate/v1
// DTO: what is owed or refunded, the total tax, what has been paid or
// withheld, and the next due date. Every figure is one the engine computed;
// this module only picks them out and names them.

import type { Estimate, Money } from "../types";

export const num = (m?: Money | null): number | null => {
  if (!m || typeof m.amount !== "string") return null;
  const n = Number.parseFloat(m.amount);
  return Number.isFinite(n) ? n : null;
};

const WHOLE = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** Whole dollars, "—" when absent. The headline figures round to whole units. */
export const dollars = (m?: Money | null): string => {
  const n = num(m);
  return n === null ? "—" : WHOLE.format(n);
};

/** "2027-01-15" as "Jan 15, 2027", read as a calendar date (no time zone shift). */
export function day(iso: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return new Intl.DateTimeFormat("en-US", { ...opts, timeZone: "UTC" }).format(d);
}

export type Balance =
  | { kind: "refund"; amount: Money | undefined }
  | { kind: "owed"; amount: Money | undefined }
  | { kind: "even" };

export function balanceOf(est: Estimate): Balance {
  const kind = est.balance?.kind;
  const amount = est.balance?.amount;
  if ((num(amount) ?? 0) === 0) return { kind: "even" };
  return kind === "refund" ? { kind: "refund", amount } : { kind: "owed", amount };
}

export type NextDue =
  /** An installment still to come: its date, and what to pay by it (0 when nothing). */
  | { kind: "installment"; due: string; pay: number; index: number; of: number; status: string }
  /** Every installment date of the year has passed. */
  /** Every installment date in the schedule is before `as_of`. */
  | { kind: "none" }
  /** The answer carries no installment schedule. */
  | { kind: "unknown" };

/** The first installment due on or after the estimate's as-of date. */
export function nextDue(est: Estimate): NextDue {
  const schedule = est.safe_harbor?.schedule ?? [];
  if (schedule.length === 0) return { kind: "unknown" };
  const i = schedule.findIndex((s) => typeof s.due === "string" && s.due >= est.as_of);
  const row = schedule[i];
  if (!row?.due) return { kind: "none" };
  return { kind: "installment", due: row.due, pay: num(row.pay) ?? 0, index: i + 1, of: schedule.length, status: row.status ?? "" };
}

const ORDINAL = ["first", "second", "third", "fourth", "fifth", "sixth"];
export const ordinal = (n: number) => ORDINAL[n - 1] ?? `${n}th`;

export interface Headline {
  /** The sentence that answers "where do we stand this year?". */
  title: string;
  tone: "positive" | "attention" | "plain";
  balance: Balance;
}

export function headline(est: Estimate): Headline {
  const balance = balanceOf(est);
  switch (balance.kind) {
    case "refund":
      return { title: `Refund of about ${dollars(balance.amount)}`, tone: "positive", balance };
    case "owed":
      return { title: `About ${dollars(balance.amount)} to pay`, tone: "attention", balance };
    case "even":
      return { title: "Paid in full, nothing to pay", tone: "plain", balance };
  }
}

/**
 * What has been paid or withheld toward the year. The refundable credits are
 * left out: `total_liability`, the total tax shown beside this, is already
 * net of them, so paid less total tax is the balance.
 */
export function paid(est: Estimate): Money | undefined {
  return est.payments?.total;
}
