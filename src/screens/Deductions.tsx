// Deductions: the standard deduction against itemizing, line by line, the
// adjustments above the line, and the credits.

import { BunchingNote, Row } from "../components/overview/panels";
import { Section } from "../components/overview/ui";
import "../components/overview/overview.css";
import type { EstimateState } from "../estimate/compute";
import { dollars, num } from "../estimate/summary";
import type { Estimate, Money } from "../types";
import { asOfLine, PageHead, WithEstimate } from "./common";

const positive = (m?: Money | null) => (num(m) ?? 0) > 0;

export function Deductions({ estimate }: { estimate: EstimateState }) {
  return (
    <WithEstimate estimate={estimate}>
      {(est) => (
        <>
          <PageHead title="Deductions" overline={asOfLine(est)} />
          <Choice est={est} />
          <BunchingNote deduction={est.deduction} />
          <Itemized est={est} />
          <Adjustments est={est} />
          <Credits est={est} />
        </>
      )}
    </WithEstimate>
  );
}

function Choice({ est }: { est: Estimate }) {
  const d = est.deduction;
  const standard = num(d?.standard) ?? 0;
  const itemized = num(d?.itemized?.total) ?? 0;
  const usingStandard = d?.chosen !== "itemized";
  const gap = Math.abs(standard - itemized);
  return (
    <Section
      title={usingStandard ? "Taking the standard deduction" : "Itemizing"}
      subtitle={`${dollars({ amount: String(gap) })} more than ${usingStandard ? "itemizing" : "the standard deduction"}`}
    >
      <ul className="rows">
        <Row label="Standard deduction" value={dollars(d?.standard)} valueHint={usingStandard ? "Used" : undefined} />
        <Row label="Itemized deductions" value={dollars(d?.itemized?.total)} valueHint={usingStandard ? undefined : "Used"} />
        <Row total label="Deduction" value={dollars(d?.amount)} />
      </ul>
    </Section>
  );
}

function Itemized({ est }: { est: Estimate }) {
  const i = est.deduction?.itemized;
  if (!i) return null;
  return (
    <Section title="Itemized, line by line" subtitle="What was paid, and what of it counts">
      <ul className="rows">
        <Row
          label="Medical"
          hint={`${dollars(i.medical_paid)} paid; only what is over ${dollars(i.medical_floor)} counts`}
          value={dollars(i.medical_deductible)}
        />
        <Row label="State and local taxes" hint={`${dollars(i.salt_paid)} paid, capped at ${dollars(i.salt_cap)}`} value={dollars(i.salt_deductible)} />
        <Row label="Mortgage interest" value={dollars(i.mortgage_interest)} />
        <Row
          label="Charitable gifts"
          hint={`${dollars(i.charitable_paid)} given; the first ${dollars(i.charitable_floor)} does not count`}
          value={dollars(i.charitable_deductible)}
        />
        <Row total label="Itemized total" value={dollars(i.total)} />
      </ul>
    </Section>
  );
}

function Adjustments({ est }: { est: Estimate }) {
  const a = est.adjustments;
  if (!positive(a?.total)) return null;
  return (
    <Section title="Adjustments" subtitle="Taken off income before the deduction">
      <ul className="rows">
        {positive(a?.hsa?.deductible) && <Row label="Health savings account" value={dollars(a?.hsa?.deductible)} />}
        {positive(a?.ira?.deductible) && <Row label="IRA contributions" value={dollars(a?.ira?.deductible)} />}
        {positive(a?.student_loan_interest?.deductible) && (
          <Row label="Student loan interest" value={dollars(a?.student_loan_interest?.deductible)} />
        )}
        <Row total label="Adjustments" value={dollars(a?.total)} />
      </ul>
    </Section>
  );
}

function Credits({ est }: { est: Estimate }) {
  const c = est.credits;
  const ctc = c?.child_tax_credit;
  const rows = [
    positive(ctc?.allowed) && (
      <Row key="ctc" label="Child tax credit" hint={`${ctc?.children ?? 0} children`} value={dollars(ctc?.allowed)} />
    ),
    positive(ctc?.additional?.amount) && (
      <Row key="actc" label="Additional child tax credit" hint="Refundable" value={dollars(ctc?.additional?.amount)} />
    ),
    positive(c?.other_nonrefundable) && <Row key="other" label="Other credits" value={dollars(c?.other_nonrefundable)} />,
    positive(c?.refundable_aotc) && (
      <Row key="aotc" label="American Opportunity credit" hint="Refundable part" value={dollars(c?.refundable_aotc)} />
    ),
  ].filter(Boolean);
  return (
    <Section title="Credits" subtitle="Taken off the tax itself">
      {rows.length ? <ul className="rows">{rows}</ul> : <p className="muted">No credits this year.</p>}
    </Section>
  );
}
