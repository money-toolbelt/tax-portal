// The first screen: where the year stands. The headline number (a refund or
// what is owed) and the tax against what has been paid, then the next due
// date, the safe harbor and the bracket, how payments have kept pace through
// the year, and one row per drill-down.

import type { Workspace } from "../App";
import { PaidTrack } from "../charts/Charts";
import { PaceChart } from "../charts/Pace";
import { harborLabel, Warnings } from "../components/overview/panels";
import "../components/overview/overview.css";
import type { EstimateState } from "../estimate/compute";
import { balanceOf, dollars, nextDue, num, paid } from "../estimate/summary";
import { href, type Screen } from "../routes";
import { ChevronRight, ICONS } from "../shell/icons";
import type { Estimate } from "../types";
import { WithEstimate } from "./common";

export function Overview({ estimate, workspace }: { estimate: EstimateState; workspace: Workspace }) {
  return (
    <>
      <h1 className="sr-only">Overview</h1>
      <WithEstimate estimate={estimate}>
        {(est) => (
          <>
            <Hero est={est} />
            <Stats est={est} />
            <PaceChart est={est} />
            <Breakdown est={est} workspace={workspace} />
            <Warnings warnings={est.warnings} />
            {estimate.kind === "ok" && estimate.precomputed && (
              <p className="footnote">
                The engine in this build does not compute estimates yet, so the demo shows one it computed ahead of time.
              </p>
            )}
          </>
        )}
      </WithEstimate>
    </>
  );
}

const SHORT = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const shortDay = (iso: string) => SHORT.format(new Date(`${iso}T00:00:00Z`));
const pct = (s?: string | null) => {
  const n = Number.parseFloat(s ?? "");
  return Number.isFinite(n) ? `${n.toFixed(1)}%` : null;
};
const sentence = (s?: string) => (s ? `${s.charAt(0).toUpperCase()}${s.slice(1)}` : "");

function Hero({ est }: { est: Estimate }) {
  const b = balanceOf(est);
  const label = b.kind === "refund" ? "Refund of about" : b.kind === "owed" ? "Left to pay, about" : "Paid in full";
  const figure = b.kind === "even" ? "$0" : dollars(b.amount);
  const tax = num(est.total_liability) ?? 0;
  const p = num(paid(est)) ?? 0;
  const over = p - tax;
  return (
    <section className="hero" aria-labelledby="hero-title">
      <h2 id="hero-title" className="hero-title" data-testid="headline">
        <span className="hero-label">{label}</span>{" "}
        <span className={`hero-figure ${b.kind === "refund" ? "pos" : b.kind === "owed" ? "neg" : ""}`}>{figure}</span>
      </h2>
      <p className="hero-sub">
        {[String(est.tax_year), sentence(est.filing_status_label), est.as_of && `as of ${shortDay(est.as_of)}`].filter(Boolean).join(" · ")}
      </p>
      <PaidTrack tax={tax} paid={p} />
      <dl className="track-legend">
        <div>
          <dt>Total tax</dt>
          <dd data-testid="total-tax">{dollars(est.total_liability)}</dd>
        </div>
        <div className="end">
          <dt>Paid or withheld</dt>
          <dd data-testid="paid">{dollars(paid(est))}</dd>
          {over !== 0 && (
            <dd className={`track-over-note ${over > 0 ? "pos" : "neg"}`}>
              {over > 0 ? `${dollars({ amount: String(over) })} over` : `${dollars({ amount: String(-over) })} short`}
            </dd>
          )}
        </div>
      </dl>
    </section>
  );
}

function Stats({ est }: { est: Estimate }) {
  const next = nextDue(est);
  const sh = est.safe_harbor;
  const marginal = est.tax?.marginal_ordinary_rate;
  const effective = pct(est.effective_rate?.on_agi);
  return (
    <dl className="stats">
      <div>
        <dt>Next due</dt>
        {next.kind === "installment" ? (
          <dd data-testid="next-due">
            {shortDay(next.due)}
            <small className={next.pay > 0 ? "neg" : undefined}>
              {next.pay > 0 ? `Pay ${dollars({ amount: String(next.pay) })}` : "Nothing to pay"}
            </small>
            <small>
              {next.index} of {next.of}
            </small>
          </dd>
        ) : next.kind === "none" ? (
          <dd>
            None<small>Every {est.tax_year} date has passed</small>
          </dd>
        ) : (
          <dd>
            —<small>No installment dates</small>
          </dd>
        )}
      </div>
      <div>
        <dt>Safe harbor</dt>
        <dd>
          <span className={sh?.status === "covered" ? "pos" : sh?.status?.includes("short") ? "neg" : undefined}>
            {harborLabel(sh?.status)}
          </span>
          {sh?.binding?.label && <small>{sentence(sh.binding.label)}</small>}
        </dd>
      </div>
      <div>
        <dt>Bracket</dt>
        <dd>
          {marginal ?? "—"}
          {effective && <small>Effective {effective}</small>}
        </dd>
      </div>
    </dl>
  );
}

function Breakdown({ est, workspace }: { est: Estimate; workspace: Workspace }) {
  const files = Object.keys(workspace.meta).length;
  const rows: { id: Screen; label: string; value: string; hint: string }[] = [
    { id: "income", label: "Income", value: dollars(est.income?.gross), hint: `Taxable ${dollars(est.taxable_income?.total)}` },
    {
      id: "deductions",
      label: "Deductions",
      value: dollars(est.deduction?.amount),
      hint: est.deduction?.chosen === "itemized" ? "Itemized" : "Standard deduction",
    },
    { id: "gains", label: "Gains", value: dollars(est.income?.capital?.net_total), hint: "Net capital gain" },
    { id: "payments", label: "Payments", value: dollars(paid(est)), hint: "Withholding and estimated payments" },
    { id: "year", label: "Tax year", value: String(est.tax_year), hint: "Rates, brackets and limits" },
    { id: "sources", label: "Sources", value: `${files} file${files === 1 ? "" : "s"}`, hint: "Where the numbers come from" },
  ];
  return (
    <section aria-labelledby="breakdown-title">
      <h2 id="breakdown-title" className="group-title">
        Breakdown
      </h2>
      <ul className="group">
        {rows.map((r) => {
          const Icon = ICONS[r.id];
          return (
            <li key={r.id}>
              <a className="row-link" href={href(r.id)}>
                <span className="row-icon">
                  <Icon size={18} />
                </span>
                <span className="row-label">
                  {r.label}
                  <small>{r.hint}</small>
                </span>
                <span className="row-value">{r.value}</span>
                <ChevronRight className="chev" size={18} />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
