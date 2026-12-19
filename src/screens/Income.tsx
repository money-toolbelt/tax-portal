// Income: where it comes from, how it becomes taxable income, the tax on it
// bracket by bracket, and what another dollar would cost.

import { BracketChart } from "../charts/Charts";
import { IncomeBySource, MassachusettsCard, Row } from "../components/overview/panels";
import { NextDollarCard, TaxBracketsCard } from "../components/overview/TaxPanels";
import { Section } from "../components/overview/ui";
import "../components/overview/overview.css";
import type { EstimateState } from "../estimate/compute";
import { dollars, num } from "../estimate/summary";
import type { Estimate } from "../types";
import { asOfLine, PageHead, WithEstimate } from "./common";

const minus = (m?: { amount: string } | null) => ((num(m) ?? 0) > 0 ? `−${dollars(m)}` : dollars(m));

export function Income({ estimate }: { estimate: EstimateState }) {
  return (
    <WithEstimate estimate={estimate}>
      {(est) => {
        const trails = { provenance: est.provenance, decisions: undefined, focus: null };
        return (
          <>
            <PageHead title="Income" overline={asOfLine(est)} />
            <IncomeHero est={est} />
            <WhereItSits est={est} />
            <IncomeBySource est={est} trails={trails} />
            <ToTaxable est={est} />
            <TaxOnIt est={est} />
            <TaxBracketsCard tax={est.tax} effective={est.effective_rate} />
            <NextDollarCard nd={est.next_dollar} />
            <MassachusettsCard ma={est.ma} />
          </>
        );
      }}
    </WithEstimate>
  );
}

function IncomeHero({ est }: { est: Estimate }) {
  const d = est.deduction;
  return (
    <section className="hero hero-small">
      <p className="hero-label">Total income</p>
      <p className="hero-figure">{dollars(est.income?.gross)}</p>
      <p className="hero-sub">
        Taxable {dollars(est.taxable_income?.total)} after the {dollars(d?.amount)}{" "}
        {d?.chosen === "itemized" ? "of itemized deductions" : "standard deduction"}
      </p>
    </section>
  );
}

/** Where ordinary taxable income sits in the brackets it reaches. */
function WhereItSits({ est }: { est: Estimate }) {
  const at = num(est.taxable_income?.ordinary);
  const bands = (est.tax?.ordinary_bands ?? []).flatMap((b) =>
    b.rate && b.from ? [{ rate: b.rate, from: num(b.from) ?? 0, to: num(b.up_to) ?? Math.max(num(b.from) ?? 0, at ?? 0) }] : [],
  );
  if (at === null || bands.length === 0) return null;
  return (
    <section className="panel" aria-labelledby="sits-title">
      <div className="panel-head">
        <h2 id="sits-title">Where your taxable income sits</h2>
        <p>Ordinary taxable income in the {est.tax_year} brackets. Long-term gains and qualified dividends are taxed apart.</p>
      </div>
      <BracketChart bands={bands} at={at} title="Ordinary taxable income in the brackets" />
    </section>
  );
}

function ToTaxable({ est }: { est: Estimate }) {
  const d = est.deduction;
  return (
    <Section title="From income to taxable income">
      <ul className="rows">
        <Row label="Total income" value={dollars(est.income?.gross)} />
        {(num(est.adjustments?.total) ?? 0) > 0 && <Row label="Adjustments" value={minus(est.adjustments?.total)} />}
        <Row label="Adjusted gross income" hint="AGI" value={dollars(est.income?.agi)} />
        <Row
          label={d?.chosen === "itemized" ? "Itemized deductions" : "Standard deduction"}
          value={minus(d?.amount)}
        />
        <Row total label="Taxable income" value={dollars(est.taxable_income?.total)} />
        <Row label="Taxed at ordinary rates" value={dollars(est.taxable_income?.ordinary)} />
        <Row label="Taxed at capital-gain rates" value={dollars(est.taxable_income?.preferential)} />
      </ul>
    </Section>
  );
}

function TaxOnIt({ est }: { est: Estimate }) {
  const ctc = est.credits?.child_tax_credit?.allowed;
  const other = est.credits?.other_nonrefundable;
  const niit = est.surtaxes?.niit?.liability;
  const medicare = est.surtaxes?.additional_medicare?.liability;
  return (
    <Section title="The tax on it" subtitle={est.effective_rate?.on_agi ? `Effective rate ${est.effective_rate.on_agi} of AGI` : undefined}>
      <ul className="rows">
        <Row label="Ordinary tax" value={dollars(est.tax?.ordinary)} />
        <Row label="Capital-gain rate tax" value={dollars(est.tax?.preferential)} />
        <Row label="Tax before credits" value={dollars(est.tax?.before_credits)} />
        {(num(est.amt?.amount) ?? 0) > 0 && <Row label="Alternative minimum tax" value={dollars(est.amt?.amount)} />}
        {(num(ctc) ?? 0) > 0 && <Row label="Child tax credit" value={minus(ctc)} />}
        {(num(other) ?? 0) > 0 && <Row label="Other credits" value={minus(other)} />}
        {(num(niit) ?? 0) > 0 && <Row label="Net investment income tax" value={dollars(niit)} />}
        {(num(medicare) ?? 0) > 0 && <Row label="Additional Medicare Tax" value={dollars(medicare)} />}
        {(num(est.payments?.refundable_credits) ?? 0) > 0 && (
          <Row label="Refundable credits" hint="The ACTC and the refundable American Opportunity credit" value={minus(est.payments?.refundable_credits)} />
        )}
        <Row total label="Total tax" value={dollars(est.total_liability)} />
      </ul>
    </Section>
  );
}
