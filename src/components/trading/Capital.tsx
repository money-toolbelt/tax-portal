// The capital result, how it is taxed and the net investment income tax, on
// the Trading screen.

import type { TrailCtx } from "../overview/FigureTrailTip";
import { Row } from "../overview/panels";
import { Section } from "../overview/ui";
import { RuleTip } from "../RuleTip";
import { PATHS } from "../../estimate/paths";
import { dollars, num } from "../../estimate/summary";
import { RULES } from "../../rules/catalog";
import type { Estimate } from "../../types";

export function CapitalCard({ est, trails }: { est: Estimate; trails: TrailCtx }) {
  const c = est.income?.capital;
  const stApplied = num(c?.short_term_carryforward_applied) ?? 0;
  const ltApplied = num(c?.long_term_carryforward_applied) ?? 0;
  return (
    <Section title="Capital gains" subtitle="Projected for the full year: what the estimate uses">
      <ul className="rows">
        <Row
          label="Short-term"
          hint="Held a year or less"
          extra={
            <RuleTip
              rule={RULES.holdingPeriod}
              why={`${dollars(c?.short_term_net)} net short-term, taxed as ordinary income.`}
              paths={[PATHS.shortTermGains]}
              trails={trails}
            />
          }
          value={dollars(c?.short_term_net)}
        />
        <Row
          label="Long-term"
          hint="Held more than a year"
          extra={
            <RuleTip
              rule={RULES.holdingPeriod}
              why={`${dollars(c?.long_term_net)} net long-term, taxed at capital-gain rates.`}
              paths={[PATHS.longTermGains]}
              trails={trails}
            />
          }
          value={dollars(c?.long_term_net)}
        />
        {(num(c?.capital_gain_distributions) ?? 0) > 0 && (
          <Row label="Of it, fund distributions" value={dollars(c?.capital_gain_distributions)} />
        )}
        {stApplied + ltApplied > 0 && (
          <Row label="Losses carried in, applied" value={`−${dollars({ amount: String(stApplied + ltApplied) })}`} />
        )}
        <Row total label="Net capital gain" value={dollars(c?.net_total)} />
        {(num(c?.deductible_loss) ?? 0) > 0 && (
          <Row
            label="Net loss deducted from other income"
            hint={`Up to ${dollars(c?.loss_cap)} a year`}
            value={dollars(c?.deductible_loss)}
          />
        )}
      </ul>
    </Section>
  );
}

export function RatesCard({ est }: { est: Estimate }) {
  const c = est.income?.capital;
  const bands = est.tax?.preferential_bands ?? [];
  return (
    <Section title="How the gains are taxed">
      <ul className="rows">
        <Row label="At ordinary rates" hint="Short-term gains" value={dollars(c?.ordinary_component)} />
        <Row
          label="At capital-gain rates"
          hint="Long-term gains and qualified dividends"
          value={dollars(est.taxable_income?.preferential)}
        />
        {bands.map((b, i) => (
          <Row key={i} label={`At ${b.rate}`} hint={`On ${dollars(b.income)}`} value={dollars(b.tax)} />
        ))}
        <Row total label="Capital-gain rate tax" value={dollars(est.tax?.preferential)} />
      </ul>
    </Section>
  );
}

export function NiitCard({ est }: { est: Estimate }) {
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
        <Row
          label="Net investment income"
          extra={
            <RuleTip
              rule={RULES.niit}
              why={
                owed
                  ? `${n.rate} on the smaller of ${dollars(n.net_investment_income)} of investment income and ${dollars(n.magi_over_threshold)} of income over ${dollars(n.threshold)}.`
                  : `Income is under the ${dollars(n.threshold)} threshold, so none is owed.`
              }
            />
          }
          value={dollars(n.net_investment_income)}
        />
        <Row
          label="Income over the threshold"
          hint={`Threshold ${dollars(n.threshold)}`}
          value={dollars(n.magi_over_threshold)}
        />
        <Row total label="Tax" value={dollars(n.liability)} />
      </ul>
    </Section>
  );
}
