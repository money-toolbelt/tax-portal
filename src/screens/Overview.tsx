// The first screen: where the year stands. One sentence answers it (a refund
// or what is owed), then the total tax, what has been paid or withheld and
// the next due date, then one row per drill-down.

import { ChevronRight } from "lucide-react";
import type { Workspace } from "../App";
import { harborLabel, harborTone, Warnings } from "../components/overview/panels";
import "../components/overview/overview.css";
import type { EstimateState } from "../estimate/compute";
import { day, dollars, headline, nextDue, num, ordinal, paid } from "../estimate/summary";
import { href, type Screen } from "../routes";
import { ICONS } from "../shell/icons";
import type { Estimate } from "../types";
import { asOfLine, WithEstimate } from "./common";

export function Overview({ estimate, workspace }: { estimate: EstimateState; workspace: Workspace }) {
  return (
    <>
      <h1 className="sr-only">Overview</h1>
      <WithEstimate estimate={estimate}>
        {(est) => (
          <>
            <Glance est={est} precomputed={estimate.kind === "ok" && estimate.precomputed} />
            <DrillDowns est={est} workspace={workspace} />
            <Warnings warnings={est.warnings} />
          </>
        )}
      </WithEstimate>
    </>
  );
}

function NextDueFigure({ est }: { est: Estimate }) {
  const next = nextDue(est);
  if (next.kind === "unknown") {
    return (
      <div className="figure">
        <dt>Next due</dt>
        <dd>
          —<small>No installment dates in this estimate</small>
        </dd>
      </div>
    );
  }
  if (next.kind === "none") {
    return (
      <div className="figure">
        <dt>Next due</dt>
        <dd>
          None
          <small>Every {est.tax_year} installment date has passed</small>
        </dd>
      </div>
    );
  }
  return (
    <div className="figure">
      <dt>
        Next due
        <small>
          {ordinal(next.index)} of {next.of} installments
        </small>
      </dt>
      <dd>
        {day(next.due)}
        <small className={next.pay > 0 ? "attention" : undefined}>
          {next.pay > 0 ? `Pay ${dollars({ amount: String(next.pay) })}` : "Nothing to pay"}
        </small>
      </dd>
    </div>
  );
}

function Glance({ est, precomputed }: { est: Estimate; precomputed: boolean }) {
  const h = headline(est);
  const p = est.payments;
  const planned = (num(p?.planned_additional_withholding) ?? 0) > 0;
  return (
    <section className="card glance" aria-labelledby="glance-title">
      <p className="overline">{asOfLine(est)}</p>
      <h2 id="glance-title" className={`glance-title ${h.tone}`} data-testid="headline">
        {h.title}
      </h2>
      <p className="glance-line">
        {est.filing_status_label ? `${est.filing_status_label.charAt(0).toUpperCase()}${est.filing_status_label.slice(1)} · ` : ""}
        Safe harbor{" "}
        <span className={`pill pill-${harborTone(est.safe_harbor?.status)}`}>{harborLabel(est.safe_harbor?.status).toLowerCase()}</span>
      </p>
      <dl className="figures">
        <div className="figure">
          <dt>
            Total tax
            <small>Projected for the full year</small>
          </dt>
          <dd data-testid="total-tax">{dollars(est.total_liability)}</dd>
        </div>
        <div className="figure">
          <dt>
            Paid or withheld
            <small>{planned ? "Including planned withholding" : "Withholding and estimated payments"}</small>
          </dt>
          <dd data-testid="paid">{dollars(paid(est))}</dd>
        </div>
        <NextDueFigure est={est} />
      </dl>
      {precomputed && (
        <p className="muted small">
          The engine in this build does not compute estimates yet, so the demo shows one it computed ahead of time.
        </p>
      )}
    </section>
  );
}

function DrillDowns({ est, workspace }: { est: Estimate; workspace: Workspace }) {
  const files = Object.keys(workspace.meta).length;
  const rows: { id: Screen; label: string; value: string; hint: string }[] = [
    { id: "income", label: "Income", value: dollars(est.income?.gross), hint: `Taxable ${dollars(est.taxable_income?.total)}` },
    { id: "gains", label: "Gains", value: dollars(est.income?.capital?.net_total), hint: "Net capital gains" },
    {
      id: "deductions",
      label: "Deductions",
      value: dollars(est.deduction?.amount),
      hint: est.deduction?.chosen === "itemized" ? "Itemized" : "Standard deduction",
    },
    { id: "payments", label: "Payments", value: dollars(paid(est)), hint: "Withholding and estimated payments" },
    { id: "year", label: "Tax year", value: String(est.tax_year), hint: "Rates, brackets and limits" },
    { id: "sources", label: "Sources", value: `${files} file${files === 1 ? "" : "s"}`, hint: "Where the numbers come from" },
  ];
  return (
    <section className="card card-flush" aria-labelledby="details-title">
      <div className="card-head">
        <div>
          <h2 id="details-title">Details</h2>
        </div>
      </div>
      <ul className="rows link-rows">
        {rows.map((r) => {
          const Icon = ICONS[r.id];
          return (
            <li key={r.id} className="row">
              <a className="row-link" href={href(r.id)}>
                <span className="row-icon">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <span className="row-label">
                  {r.label}
                  <small>{r.hint}</small>
                </span>
                <span className="row-value">{r.value}</span>
                <ChevronRight className="chev" size={20} aria-hidden="true" />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
