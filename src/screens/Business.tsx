// Small business: Schedule C. No engine sends a business yet, so until one
// does the screen says so and lists the rules it will apply, each with its
// guidance. Once the estimate carries `business[]`, each business shows its
// profit, its self-employment tax and QBI deduction, and every rule the
// engine applied, in the engine's own words and citations.

import { RuleTip } from "../components/RuleTip";
import type { TrailCtx } from "../components/overview/FigureTrailTip";
import { Row } from "../components/overview/panels";
import { Section } from "../components/overview/ui";
import "../components/overview/overview.css";
import type { EstimateState } from "../estimate/compute";
import { dollars, num } from "../estimate/summary";
import { BUSINESS_RULES, RULES } from "../rules/catalog";
import type { BusinessRule, Estimate, ScheduleCBusiness } from "../types";
import { asOfLine, PageHead, WithEstimate } from "./common";

export function Business({ estimate }: { estimate: EstimateState }) {
  return (
    <WithEstimate estimate={estimate}>
      {(est) => (
        <>
          <PageHead title="Small business" overline={asOfLine(est)} />
          {est.business && est.business.length > 0 ? <Businesses est={est} /> : <Waiting />}
        </>
      )}
    </WithEstimate>
  );
}

function Waiting() {
  return (
    <>
      <p className="callout" data-testid="business-waiting">
        Not in the estimate yet. The Schedule C engine is being built; once it is, this section shows each
        business&apos;s profit, its deductions and the tax on it, with every rule explained and cited by the engine.
      </p>
      <Section title="The rules it will apply" subtitle="Schedule C, Form 4562 and Schedule SE">
        <ul className="rows" aria-label="Schedule C rules">
          {BUSINESS_RULES.map((id) => (
            <Row key={id} label={RULES[id].title} extra={<RuleTip rule={RULES[id]} />} value="—" />
          ))}
        </ul>
      </Section>
    </>
  );
}

function Businesses({ est }: { est: Estimate }) {
  const trails: TrailCtx = { provenance: est.provenance, decisions: undefined, focus: null };
  return (
    <>
      {(est.business ?? []).map((b, i) => (
        <BusinessCard key={b.id ?? `${b.name}-${i}`} b={b} trails={trails} />
      ))}
    </>
  );
}

/** A rule as the engine explained it: its text and citation verbatim. */
const engineRule = (r: BusinessRule) => ({ title: r.title, what: r.explanation, cites: [{ text: r.citation }] });

function BusinessCard({ b, trails }: { b: ScheduleCBusiness; trails: TrailCtx }) {
  return (
    <Section title={b.name} subtitle="Schedule C">
      <ul className="rows">
        {num(b.gross_receipts) !== null && <Row label="Gross receipts" value={dollars(b.gross_receipts)} />}
        {num(b.expenses) !== null && <Row label="Expenses" value={dollars(b.expenses)} />}
        <Row total label="Net profit" extra={<RuleTip rule={RULES.scheduleC} />} value={dollars(b.net_profit)} />
        {(b.rules ?? []).map((r) => (
          <Row
            key={r.id}
            label={r.title}
            extra={<RuleTip rule={engineRule(r)} paths={r.figures ?? []} trails={trails} />}
            value={r.amount ? dollars(r.amount) : "—"}
          />
        ))}
        {num(b.se_tax) !== null && (
          <Row label="Self-employment tax" extra={<RuleTip rule={RULES.seTax} />} value={dollars(b.se_tax)} />
        )}
        {num(b.se_tax_deduction) !== null && (
          <Row label="Half of it, deducted from income" value={dollars(b.se_tax_deduction)} />
        )}
        {num(b.qbi_deduction) !== null && (
          <Row label="QBI deduction" extra={<RuleTip rule={RULES.qbi} />} value={dollars(b.qbi_deduction)} />
        )}
      </ul>
    </Section>
  );
}
