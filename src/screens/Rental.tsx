// Rental: the Schedule E result and what the passive activity loss limit
// does with it, each rule with its guidance. The estimate carries the net
// result, not each property's lines; their trails show where they came from.

import { RuleTip } from "../components/RuleTip";
import type { TrailCtx } from "../components/overview/FigureTrailTip";
import { Row } from "../components/overview/panels";
import { Section } from "../components/overview/ui";
import "../components/overview/overview.css";
import { State } from "../components/ui";
import type { EstimateState } from "../estimate/compute";
import { dollars, num } from "../estimate/summary";
import { RULES } from "../rules/catalog";
import { Building } from "../shell/icons";
import type { Estimate } from "../types";
import { asOfLine, PageHead, WithEstimate } from "./common";

/** The scenario paths of the rental worksheets, from the trails. */
const rentalPaths = (est: Estimate) => Object.keys(est.provenance ?? {}).filter((p) => p.startsWith("schedule_e"));

export function Rental({ estimate }: { estimate: EstimateState }) {
  return (
    <WithEstimate estimate={estimate}>
      {(est) => {
        const trails: TrailCtx = { provenance: est.provenance, decisions: undefined, focus: null };
        const p = est.income?.passive;
        const has = [est.income?.schedule_e_net, p?.rental_net, p?.prior_suspended, p?.suspended_carryforward].some(
          (x) => (num(x) ?? 0) !== 0,
        );
        return (
          <>
            <PageHead title="Rental" overline={asOfLine(est)} />
            {has ? (
              <>
                <section className="hero hero-small">
                  <p className="hero-label">Rental result, Schedule E</p>
                  <p className="hero-figure">{dollars(est.income?.schedule_e_net)}</p>
                  <p className="hero-sub">
                    {p ? `${dollars(p.allowed)} of it reaches income this year` : "Rents less the property's expenses"}
                  </p>
                </section>
                <SaleNote est={est} />
                <ScheduleECard est={est} trails={trails} />
                <PassiveCard est={est} trails={trails} />
              </>
            ) : (
              <State icon={<Building size={22} />} title={`No rental in ${est.tax_year}`}>
                <p>A rental shows here once the scenario has a Schedule E worksheet.</p>
              </State>
            )}
          </>
        );
      }}
    </WithEstimate>
  );
}

function ScheduleECard({ est, trails }: { est: Estimate; trails: TrailCtx }) {
  const paths = rentalPaths(est);
  const net = num(est.income?.schedule_e_net) ?? 0;
  return (
    <Section title="Schedule E" subtitle="Projected for the full year">
      <ul className="rows">
        <Row
          label="Rents less expenses"
          hint={net < 0 ? "A loss" : undefined}
          extra={
            <RuleTip
              rule={RULES.rentalNet}
              why={`The worksheets' rents less their expenses come to ${dollars(est.income?.schedule_e_net)}.`}
              paths={paths}
              trails={trails}
            />
          }
          value={dollars(est.income?.schedule_e_net)}
        />
        <Row
          label="Depreciation"
          hint="In the expenses above"
          extra={
            <RuleTip
              rule={RULES.rentalDepreciation}
              why="Each worksheet's depreciation is one of its expenses: entered by hand, or worked out from the recorded assets."
              paths={paths.filter((x) => x.endsWith(".depreciation") || x.includes(".assets"))}
              trails={trails}
            />
          }
          value="Included"
        />
      </ul>
    </Section>
  );
}

function PassiveCard({ est, trails }: { est: Estimate; trails: TrailCtx }) {
  const p = est.income?.passive;
  if (!p) return null;
  const rental = num(p.rental_net) ?? 0;
  const priorIn = num(p.prior_suspended) ?? 0;
  const out = num(p.suspended_carryforward) ?? 0;
  let why: string;
  if (p.non_passive) {
    why = "The rental is not passive (a real estate professional's), so its whole result reaches income.";
  } else if (p.disposed) {
    why = `The rental was sold this year, so ${dollars(p.released)} of suspended loss is released against all income.`;
  } else if (rental < 0 || priorIn > 0) {
    why =
      `Income for the allowance is ${dollars(p.allowance_magi)}, so the allowance is ${dollars(p.special_allowance)}. ` +
      `${dollars(p.allowed)} reaches income this year and ${dollars(p.suspended_carryforward)} is suspended.`;
  } else {
    why = "The rental made money, so the limit takes nothing; a profit is passive income that frees suspended losses.";
  }
  return (
    <Section title="Passive loss limit" subtitle={p.non_passive ? "Not passive: no limit" : "Section 469"}>
      <ul className="rows">
        <Row
          label="This year's rental result"
          extra={<RuleTip rule={RULES.passiveLoss} why={why} />}
          value={dollars(p.rental_net)}
        />
        {priorIn > 0 && (
          <Row
            label="Suspended loss carried in"
            hint="Last year's Form 8582"
            extra={
              <RuleTip
                rule={RULES.passiveLoss}
                why={`${dollars(p.prior_suspended)} of earlier years' loss was waiting for passive income or a sale.`}
                paths={["passive_loss_carryforward"]}
                trails={trails}
              />
            }
            value={dollars(p.prior_suspended)}
          />
        )}
        {!p.non_passive && (
          <Row
            label="Special allowance"
            hint="Up to $25,000, less half of income over $100,000"
            value={dollars(p.special_allowance)}
          />
        )}
        {(num(p.released) ?? 0) > 0 && <Row label="Released by the sale" value={dollars(p.released)} />}
        <Row label="Reaches income this year" value={dollars(p.allowed)} />
        <Row
          total
          label="Suspended, carried to next year"
          value={dollars(p.suspended_carryforward)}
          valueHint={out > 0 ? "Released on a sale" : undefined}
        />
      </ul>
    </Section>
  );
}

/** A rental sold this year: the engine's own caveat on the sale, verbatim. */
function SaleNote({ est }: { est: Estimate }) {
  const note = est.warnings?.find(
    (w) =>
      w.code === "rental_sale_1250" || w.code === "rental_sale_1231_loss" || w.code === "rental_sale_no_gain_no_loss",
  )?.message;
  if (!est.income?.passive?.disposed && !note) return null;
  return (
    <p className="callout" data-testid="rental-sale">
      {est.income?.passive?.disposed
        ? "Sold this year: its suspended passive losses are released in full against income. "
        : ""}
      {note}
    </p>
  );
}
