// Gains: short- and long-term results, how the net is taxed, the net
// investment income tax, and the losses banked for later years.

import { Bars } from "../shell/icons";
import { BarList } from "../charts/Charts";
import { Row } from "../components/overview/panels";
import { BankedLosses } from "../components/overview/TaxPanels";
import { Section } from "../components/overview/ui";
import "../components/overview/overview.css";
import { State } from "../components/ui";
import type { EstimateState } from "../estimate/compute";
import { dollars, num } from "../estimate/summary";
import type { Estimate } from "../types";
import { asOfLine, PageHead, WithEstimate } from "./common";

export function Gains({ estimate }: { estimate: EstimateState }) {
  return (
    <WithEstimate estimate={estimate}>
      {(est) => {
        const trails = { provenance: est.provenance, decisions: undefined, focus: null };
        const c = est.income?.capital;
        const any = [c?.short_term_net, c?.long_term_net, c?.net_total, c?.capital_gain_distributions].some((m) => (num(m) ?? 0) !== 0);
        return (
          <>
            <PageHead title="Gains" overline={asOfLine(est)} />
            {any ? (
              <>
                <GainsChart est={est} />
                <CapitalCard est={est} />
                <RatesCard est={est} />
              </>
            ) : (
              <State icon={<Bars size={22} />} title={`No capital gains or losses in ${est.tax_year}`}>
                <p>Sales and fund distributions show here once the scenario has them.</p>
              </State>
            )}
            <NiitCard est={est} />
            <BankedLosses income={est.income} warnings={est.warnings} trails={trails} />
          </>
        );
      }}
    </WithEstimate>
  );
}

function GainsChart({ est }: { est: Estimate }) {
  const c = est.income?.capital;
  return (
    <section className="panel" aria-labelledby="gains-chart-title">
      <div className="panel-head">
        <h2 id="gains-chart-title">Short against long term</h2>
        <p>
          The year&apos;s net results by holding period. A chart by month needs dated sales, which the estimate does not
          carry yet.
        </p>
      </div>
      <BarList
        title="Net gains by holding period"
        items={[
          { label: "Short-term", hint: "Taxed as ordinary income", value: num(c?.short_term_net) ?? 0 },
          { label: "Long-term", hint: "Taxed at capital-gain rates", value: num(c?.long_term_net) ?? 0 },
        ]}
      />
    </section>
  );
}

function CapitalCard({ est }: { est: Estimate }) {
  const c = est.income?.capital;
  const stApplied = num(c?.short_term_carryforward_applied) ?? 0;
  const ltApplied = num(c?.long_term_carryforward_applied) ?? 0;
  return (
    <Section title="Capital gains" subtitle="Projected for the full year">
      <ul className="rows">
        <Row label="Short-term" hint="Held a year or less" value={dollars(c?.short_term_net)} />
        <Row label="Long-term" hint="Held more than a year" value={dollars(c?.long_term_net)} />
        {(num(c?.capital_gain_distributions) ?? 0) > 0 && (
          <Row label="Of it, fund distributions" value={dollars(c?.capital_gain_distributions)} />
        )}
        {stApplied + ltApplied > 0 && (
          <Row label="Losses carried in, applied" value={`−${dollars({ amount: String(stApplied + ltApplied) })}`} />
        )}
        <Row total label="Net capital gain" value={dollars(c?.net_total)} />
        {(num(c?.deductible_loss) ?? 0) > 0 && (
          <Row label="Net loss deducted from other income" hint={`Up to ${dollars(c?.loss_cap)} a year`} value={dollars(c?.deductible_loss)} />
        )}
      </ul>
    </Section>
  );
}

function RatesCard({ est }: { est: Estimate }) {
  const c = est.income?.capital;
  const bands = est.tax?.preferential_bands ?? [];
  return (
    <Section title="How the gains are taxed">
      <ul className="rows">
        <Row label="At ordinary rates" hint="Short-term gains" value={dollars(c?.ordinary_component)} />
        <Row label="At capital-gain rates" hint="Long-term gains and qualified dividends" value={dollars(est.taxable_income?.preferential)} />
        {bands.map((b, i) => (
          <Row key={i} label={`At ${b.rate}`} hint={`On ${dollars(b.income)}`} value={dollars(b.tax)} />
        ))}
        <Row total label="Capital-gain rate tax" value={dollars(est.tax?.preferential)} />
      </ul>
    </Section>
  );
}

function NiitCard({ est }: { est: Estimate }) {
  const n = est.surtaxes?.niit;
  if (!n) return null;
  const owed = (num(n.liability) ?? 0) > 0;
  return (
    <Section
      title="Net investment income tax"
      subtitle={owed ? undefined : `None this year: income is under the ${dollars(n.threshold)} threshold`}
      right={<span className={`pill ${owed ? "pill-warn" : "pill-ok"}`}>{owed ? n.rate : "None"}</span>}
    >
      <ul className="rows">
        <Row label="Net investment income" value={dollars(n.net_investment_income)} />
        <Row label="Income over the threshold" hint={`Threshold ${dollars(n.threshold)}`} value={dollars(n.magi_over_threshold)} />
        <Row total label="Tax" value={dollars(n.liability)} />
      </ul>
    </Section>
  );
}
