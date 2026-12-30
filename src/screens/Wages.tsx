// Wages: the W-2 side of the return. Its figures are certain once the W-2s
// are in (box 1 and box 2 are what the return uses), so the screen says
// where each came from: the W-2 itself, or paystubs projected to the year
// end until it arrives.

import { RuleTip } from "../components/RuleTip";
import type { TrailCtx } from "../components/overview/FigureTrailTip";
import { Row } from "../components/overview/panels";
import { Section } from "../components/overview/ui";
import "../components/overview/overview.css";
import type { EstimateState } from "../estimate/compute";
import { day, dollars, num } from "../estimate/summary";
import { RULES } from "../rules/catalog";
import type { Estimate, FigureTrail } from "../types";
import { asOfLine, PageHead, WithEstimate } from "./common";

export interface Employer {
  name: string;
  status?: string;
}

/** The registry's employers, from entities.json's text: none when it is
 *  missing or does not read. */
export function employersIn(entitiesText?: string): Employer[] {
  if (!entitiesText) return [];
  try {
    const v = JSON.parse(entitiesText) as { entities?: { name?: unknown; kind?: unknown; status?: unknown }[] };
    return (v.entities ?? [])
      .filter((e) => e.kind === "employer" && typeof e.name === "string")
      .map((e) => ({ name: e.name as string, status: typeof e.status === "string" ? e.status : undefined }));
  } catch {
    return [];
  }
}

/** Where the wages figure came from, as one sentence. */
export function wagesSource(trail: FigureTrail | undefined): { fromW2: boolean; text: string } {
  if (
    trail &&
    (trail.kind === "sourced" || trail.kind === "sourced-stale") &&
    /w-?2/i.test(`${trail.source.kind} ${trail.source.ref}`)
  ) {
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

export function Wages({ estimate, entitiesText }: { estimate: EstimateState; entitiesText?: string }) {
  const employers = employersIn(entitiesText);
  return (
    <WithEstimate estimate={estimate}>
      {(est) => {
        const trails: TrailCtx = { provenance: est.provenance, decisions: undefined, focus: null };
        const source = wagesSource(est.provenance?.wages);
        return (
          <>
            <PageHead title="Wages" overline={asOfLine(est)} />
            <section className="hero hero-small">
              <p className="hero-label">Wages, W-2 box 1</p>
              <p className="hero-figure">{dollars(est.income?.total_wages ?? est.income?.wages)}</p>
              <p className="hero-sub">Federal tax withheld {dollars(est.payments?.withholding_total)} for the year</p>
            </section>
            <p className={`callout${source.fromW2 ? "" : " callout-warn"}`} data-testid="wages-source">
              {source.text}
            </p>
            <EmployersCard employers={employers} />
            <PayCard est={est} trails={trails} />
            <AdditionalMedicareCard est={est} />
          </>
        );
      }}
    </WithEstimate>
  );
}

function EmployersCard({ employers }: { employers: Employer[] }) {
  return (
    <Section title="Employers" subtitle="Each sends its W-2 by the end of January">
      {employers.length === 0 ? (
        <p className="card-sub">No employer is registered in entities.json, the list of who sends tax forms.</p>
      ) : (
        <ul className="rows" aria-label="Employers">
          {employers.map((e) => (
            <Row
              key={e.name}
              label={e.name}
              value="W-2"
              hint={e.status && e.status !== "active" ? e.status : undefined}
            />
          ))}
        </ul>
      )}
      {employers.length > 1 && (
        <p className="card-sub">The estimate carries one total for all W-2s, not a figure per employer.</p>
      )}
    </Section>
  );
}

function PayCard({ est, trails }: { est: Estimate; trails: TrailCtx }) {
  const i = est.income;
  const p = est.payments;
  const care = num(i?.taxable_dependent_care_benefits) ?? 0;
  const planned = num(p?.planned_additional_withholding) ?? 0;
  const other = (num(p?.backup_withholding) ?? 0) + (num(p?.retirement_withholding) ?? 0);
  return (
    <Section title="Pay and withholding" subtitle="Projected for the full year">
      <ul className="rows">
        <Row
          label="Wages"
          hint="W-2 box 1, Form 1040 line 1a"
          extra={
            <RuleTip
              rule={RULES.wages}
              why={`${dollars(i?.wages)} across all W-2s. ${wagesSource(est.provenance?.wages).text}`}
              paths={["wages"]}
              trails={trails}
            />
          }
          value={dollars(i?.wages)}
        />
        {care > 0 && (
          <>
            <Row
              label="Dependent care benefits over the limit"
              hint="Taxed as wages"
              extra={
                <RuleTip
                  rule={RULES.dependentCare}
                  why={`${dollars(i?.taxable_dependent_care_benefits)} of box 10 is over what is tax-free.`}
                />
              }
              value={dollars(i?.taxable_dependent_care_benefits)}
            />
            <Row total label="Total wages" hint="Form 1040 line 1z" value={dollars(i?.total_wages)} />
          </>
        )}
        <Row
          label="Federal tax withheld so far"
          hint="W-2 box 2, year to date"
          extra={
            <RuleTip
              rule={RULES.withholding}
              why={`${dollars(p?.federal_withholding_ytd)} withheld through ${day(est.as_of)}${planned > 0 ? `, and ${dollars(p?.planned_additional_withholding)} more planned by the year end` : ""}.`}
              paths={["federal_withholding_ytd", "planned_additional_withholding"]}
              trails={trails}
            />
          }
          value={dollars(p?.federal_withholding_ytd)}
        />
        {planned > 0 && <Row label="Planned through the year end" value={dollars(p?.planned_additional_withholding)} />}
        {other > 0 && (
          <Row
            label="Withheld from 1099s"
            hint="Dividends, interest and retirement payouts"
            value={dollars({ amount: String(other) })}
          />
        )}
        <Row total label="Federal tax withheld for the year" value={dollars(p?.withholding_total)} />
      </ul>
    </Section>
  );
}

function AdditionalMedicareCard({ est }: { est: Estimate }) {
  const m = est.surtaxes?.additional_medicare;
  if (!m) return null;
  const owed = (num(m.liability) ?? 0) > 0;
  const why = owed
    ? `Wages over the ${dollars(m.threshold)} threshold owe ${dollars(m.liability)}; employers withheld ${dollars(m.withheld)} of it.`
    : `Wages are under the ${dollars(m.threshold)} threshold, so none is owed.`;
  return (
    <Section
      title="Additional Medicare Tax"
      subtitle={owed ? undefined : `None: wages are under ${dollars(m.threshold)}`}
    >
      <ul className="rows">
        <Row
          label="Owed on wages"
          hint={`${m.rate ?? "0.9%"} over ${dollars(m.threshold)}`}
          extra={<RuleTip rule={RULES.additionalMedicare} why={why} />}
          value={dollars(m.liability)}
        />
        {(num(m.withheld) ?? 0) > 0 && (
          <Row label="Withheld by employers" hint="W-2 box 6, over 1.45%" value={dollars(m.withheld)} />
        )}
      </ul>
    </Section>
  );
}
