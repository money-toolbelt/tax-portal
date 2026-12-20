// Payments: what has been withheld and paid, what that leaves, the
// installment dates with what each one needs, and the safe-harbor floor.

import type { Workspace } from "../App";
import { PaidTrack } from "../charts/Charts";
import { PaceChart } from "../charts/Pace";
import { harborLabel, harborTone, Row, SafeHarborCard } from "../components/overview/panels";
import { Section } from "../components/overview/ui";
import "../components/overview/overview.css";
import { scenarioIn, type EstimateState } from "../estimate/compute";
import { balanceOf, day, dollars, num, ordinal } from "../estimate/summary";
import type { Estimate } from "../types";
import { asOfLine, PageHead, WithEstimate } from "./common";

interface Paid {
  date: string;
  amount: string;
}

/** The scenario's own list of estimated payments, each with its date. */
function estimatedPayments(files: Record<string, string>): Paid[] {
  const s = scenarioIn(files)?.value as { estimated_payments?: unknown } | null;
  const list = Array.isArray(s?.estimated_payments) ? s.estimated_payments : [];
  return list.flatMap((p: unknown) => {
    const r = p as { date?: unknown; amount?: unknown };
    return typeof r?.date === "string" && (typeof r.amount === "string" || typeof r.amount === "number")
      ? [{ date: r.date, amount: String(r.amount) }]
      : [];
  });
}

export function Payments({ estimate, workspace }: { estimate: EstimateState; workspace: Workspace }) {
  return (
    <WithEstimate estimate={estimate}>
      {(est) => {
        const trails = { provenance: est.provenance, decisions: undefined, focus: null };
        return (
          <>
            <PageHead title="Payments" overline={asOfLine(est)} />
            <PaidHero est={est} />
            <PaceChart est={est} />
            <Paid est={est} paid={estimatedPayments(workspace.files)} />
            <Installments est={est} />
            <SafeHarborCard est={est} trails={trails} />
          </>
        );
      }}
    </WithEstimate>
  );
}

function PaidHero({ est }: { est: Estimate }) {
  const tax = num(est.total_liability) ?? 0;
  const p = num(est.payments?.total) ?? 0;
  return (
    <section className="hero hero-small">
      <p className="hero-label">Paid or withheld</p>
      <p className="hero-figure">{dollars(est.payments?.total)}</p>
      <p className="hero-sub">Against {dollars(est.total_liability)} of total tax</p>
      <PaidTrack tax={tax} paid={p} />
    </section>
  );
}

function Paid({ est, paid }: { est: Estimate; paid: Paid[] }) {
  const p = est.payments;
  const b = balanceOf(est);
  return (
    <Section title="Paid and withheld">
      <ul className="rows">
        <Row label="Withheld from pay to date" value={dollars(p?.federal_withholding_ytd)} />
        {(num(p?.planned_additional_withholding) ?? 0) > 0 && (
          <Row label="Withholding still planned" value={dollars(p?.planned_additional_withholding)} />
        )}
        {(num(p?.additional_medicare_withheld) ?? 0) > 0 && (
          <Row label="Additional Medicare Tax withheld" value={dollars(p?.additional_medicare_withheld)} />
        )}
        {(num(p?.backup_withholding) ?? 0) > 0 && <Row label="Backup withholding" value={dollars(p?.backup_withholding)} />}
        {(num(p?.retirement_withholding) ?? 0) > 0 && (
          <Row label="Withheld from retirement payouts" value={dollars(p?.retirement_withholding)} />
        )}
        {paid.map((x, i) => (
          <Row key={`${x.date}-${i}`} label="Estimated payment" hint={day(x.date)} value={dollars({ amount: x.amount })} />
        ))}
        <Row total label="Paid or withheld" value={dollars(p?.total)} />
        <Row
          label="Total tax"
          hint={
            (num(p?.refundable_credits) ?? 0) > 0
              ? `After ${dollars(p?.refundable_credits)} of refundable credits`
              : undefined
          }
          value={dollars(est.total_liability)}
        />
        <Row
          total
          label={b.kind === "refund" ? "Refund" : b.kind === "owed" ? "Left to pay" : "Balance"}
          value={
            <span className={b.kind === "refund" ? "positive" : b.kind === "owed" ? "attention" : undefined}>
              {b.kind === "even" ? "$0" : dollars(b.amount)}
            </span>
          }
        />
      </ul>
    </Section>
  );
}

const STATUS: Record<string, string> = { waived: "Waived", upcoming: "Upcoming", met: "Met", short: "Short" };

function Installments({ est }: { est: Estimate }) {
  const schedule = est.safe_harbor?.schedule ?? [];
  if (schedule.length === 0) return null;
  return (
    <Section
      title="Installment dates"
      subtitle="What the safe harbor needs paid by each date, counted from the start of the year"
      right={<span className={`pill pill-${harborTone(est.safe_harbor?.status)}`}>{harborLabel(est.safe_harbor?.status)}</span>}
    >
      <table role="table" className="table stack" aria-label="Installments">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">Due</th>
            <th role="columnheader" scope="col" className="num">
              Needed by then
            </th>
            <th role="columnheader" scope="col" className="num">
              Paid by then
            </th>
            <th role="columnheader" scope="col" className="num">
              To pay
            </th>
            <th role="columnheader" scope="col">Status</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {schedule.map((s, i) => {
            const pay = num(s.pay) ?? 0;
            const tone = s.status === "short" ? "pill-warn" : s.status === "upcoming" ? "" : "pill-ok";
            return (
              <tr role="row" key={s.due ?? i}>
                <td role="cell">
                  {s.due ? day(s.due) : "—"} <span className="muted small">({ordinal(i + 1)})</span>
                </td>
                <td role="cell" className="num" data-label="Needed by then">
                  {dollars(s.cumulative_required)}
                </td>
                <td role="cell" className="num" data-label="Paid by then">
                  {dollars(s.cumulative_credited)}
                </td>
                <td role="cell" className="num" data-label="To pay">
                  <span className={pay > 0 ? "attention" : undefined}>{dollars(s.pay)}</span>
                </td>
                <td role="cell" data-label="Status">
                  <span className={`pill ${tone}`}>{STATUS[s.status ?? ""] ?? s.status}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Section>
  );
}
