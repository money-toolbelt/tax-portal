// Rental: the Schedule E result, each property's lines, and what the passive
// activity loss limit does with it, each rule with its guidance.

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
import { PATHS, rentalPaths } from "../estimate/paths";
import { distinctNames, passiveWhy, rentalExpenses } from "../rules/why";
import type { Estimate } from "../types";
import { asOfLine, PageHead, WithEstimate } from "./common";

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
                <PropertyCards est={est} trails={trails} />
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
  const paths = rentalPaths(est.provenance);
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
              paths={paths.all}
              trails={trails}
            />
          }
          value={dollars(est.income?.schedule_e_net)}
        />
        {!est.income?.rental?.length && (
          <Row
            label="Depreciation"
            hint="In the expenses above"
            extra={
              <RuleTip
                rule={RULES.rentalDepreciation}
                why="Each worksheet's depreciation is one of its expenses: entered by hand, or worked out from the recorded assets."
                paths={paths.depreciation}
                trails={trails}
              />
            }
            value="Included"
          />
        )}
      </ul>
    </Section>
  );
}

/** One card per rental worksheet: its rents, expense lines, depreciation
 *  and net, before the passive loss limit. */
function PropertyCards({ est, trails }: { est: Estimate; trails: TrailCtx }) {
  const rentals = est.income?.rental ?? [];
  const { all, depreciation } = rentalPaths(est.provenance);
  const names = distinctNames(rentals.map((r) => r.property));
  return (
    <>
      {rentals.map((r, i) => {
        const name = names[i]!;
        const of = (ps: string[]) => ps.filter((p) => p.startsWith(`schedule_e.${i}.`));
        const dep = r.lines.depreciation;
        const computed = r.depreciation?.source === "computed";
        return (
          <Section key={`${i}-${r.property}`} title={r.property} subtitle="Schedule E, before the passive loss limit">
            <ul className="rows" aria-label={`Schedule E, ${name}`} data-testid="rental-property">
              <Row
                label="Rents received"
                hint="Line 3"
                extra={
                  <RuleTip
                    rule={RULES.rentalNet}
                    why={`${dollars(r.lines.rents)} of rent for the year.`}
                    paths={of([`schedule_e.${i}.rents`])}
                    trails={trails}
                    context={name}
                  />
                }
                value={dollars(r.lines.rents)}
              />
              {rentalExpenses(r.lines).map((e) => (
                <Row key={e.key} label={e.label} value={dollars(e.amount)} />
              ))}
              {dep && (num(dep) ?? 0) !== 0 && (
                <Row
                  label="Depreciation"
                  hint="Line 18"
                  extra={
                    <RuleTip
                      rule={RULES.rentalDepreciation}
                      why={
                        computed
                          ? `${dollars(dep)} worked out from the recorded assets${r.depreciation?.accumulated ? `; ${dollars(r.depreciation.accumulated)} taken so far, this year included` : ""}.`
                          : `${dollars(dep)}, entered in the worksheet.`
                      }
                      paths={of(depreciation)}
                      trails={trails}
                      context={name}
                    />
                  }
                  value={dollars(dep)}
                />
              )}
              <Row label="Total expenses" value={dollars(r.expenses)} />
              <Row
                total
                label="Net"
                hint={(num(r.net) ?? 0) < 0 ? "A loss" : undefined}
                extra={
                  <RuleTip
                    rule={RULES.rentalNet}
                    why={`${dollars(r.lines.rents)} of rent less ${dollars(r.expenses)} of expenses.`}
                    paths={of(all)}
                    trails={trails}
                    context={name}
                  />
                }
                value={dollars(r.net)}
              />
            </ul>
          </Section>
        );
      })}
    </>
  );
}

function PassiveCard({ est, trails }: { est: Estimate; trails: TrailCtx }) {
  const p = est.income?.passive;
  if (!p) return null;
  const priorIn = num(p.prior_suspended) ?? 0;
  const out = num(p.suspended_carryforward) ?? 0;
  const why = passiveWhy(p);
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
                paths={[PATHS.passiveLossIn]}
                trails={trails}
              />
            }
            value={dollars(p.prior_suspended)}
          />
        )}
        {!p.non_passive && (
          <Row
            label="Special allowance"
            hint="For active participation, phased out by income"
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
