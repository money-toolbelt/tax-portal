// Capital loss carryovers on the Trading screen.

import type { TrailCtx } from "../overview/FigureTrailTip";
import { Row } from "../overview/panels";
import { Section } from "../overview/ui";
import { RuleTip } from "../RuleTip";
import { PATHS } from "../../estimate/paths";
import { dollars, num } from "../../estimate/summary";
import { RULES } from "../../rules/catalog";
import type { Estimate } from "../../types";

/** Capital losses carried in from last year and out to next year. */
export function CarryoversCard({ est, trails }: { est: Estimate; trails: TrailCtx }) {
  const c = est.income?.capital;
  if (!c) return null;
  const stIn = num(c.short_term_carryforward_applied) ?? 0;
  const ltIn = num(c.long_term_carryforward_applied) ?? 0;
  const stOut = num(c.short_term_carryforward_to_next_year) ?? 0;
  const ltOut = num(c.long_term_carryforward_to_next_year) ?? 0;
  const deducted = num(c.deductible_loss) ?? 0;
  const tip = (why: string, paths: string[] = []) => (
    <RuleTip rule={RULES.carryover} why={why} paths={paths} trails={trails} />
  );
  if (stIn + ltIn + stOut + ltOut + deducted === 0) {
    return (
      <Section
        title="Capital loss carryovers"
        right={tip("No capital loss came in from last year, and none carries to next year.")}
      >
        <p className="card-sub">None carried in or out.</p>
      </Section>
    );
  }
  const inPaths = [PATHS.shortTermLossIn, PATHS.longTermLossIn];
  return (
    <Section title="Capital loss carryovers" subtitle="Losses keep their character from year to year">
      <ul className="rows">
        {stIn > 0 && (
          <Row
            label="Short-term, carried in"
            hint="From last year's Schedule D"
            extra={tip(
              `${dollars(c.short_term_carryforward_applied)} of last year's short-term loss nets against this year's short-term gains first.`,
              inPaths,
            )}
            value={`−${dollars(c.short_term_carryforward_applied)}`}
          />
        )}
        {ltIn > 0 && (
          <Row
            label="Long-term, carried in"
            hint="From last year's Schedule D"
            extra={tip(
              `${dollars(c.long_term_carryforward_applied)} of last year's long-term loss nets against this year's long-term gains first.`,
              inPaths,
            )}
            value={`−${dollars(c.long_term_carryforward_applied)}`}
          />
        )}
        {deducted > 0 && (
          <Row
            label="Net loss deducted from other income"
            hint={`Up to ${dollars(c.loss_cap)} a year`}
            extra={tip(
              `The year's net capital loss reduces other income by ${dollars(c.deductible_loss)}, the most allowed being ${dollars(c.loss_cap)}.`,
            )}
            value={dollars(c.deductible_loss)}
          />
        )}
        {(stOut > 0 || ltOut > 0) && (
          <>
            <Row
              label="Short-term, carried to next year"
              extra={tip(
                `${dollars(c.short_term_carryforward_to_next_year)} short-term and ${dollars(c.long_term_carryforward_to_next_year)} long-term loss are left after this year's netting and the yearly limit.`,
              )}
              value={dollars(c.short_term_carryforward_to_next_year)}
            />
            <Row label="Long-term, carried to next year" value={dollars(c.long_term_carryforward_to_next_year)} />
          </>
        )}
      </ul>
    </Section>
  );
}
