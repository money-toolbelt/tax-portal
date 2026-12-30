// The year's wash sales on the Trading screen.

import { Row } from "../overview/panels";
import { Section } from "../overview/ui";
import { RuleTip } from "../RuleTip";
import { dollars, num } from "../../estimate/summary";
import { RULES } from "../../rules/catalog";
import { plural, washWhy } from "../../rules/why";
import type { Estimate } from "../../types";

/** The year's § 1091 pass: what was disallowed, and where the loss went. */
export function WashSalesCard({ est }: { est: Estimate }) {
  const w = est.realized?.wash_sales;
  if (!w) return null;
  const total = num(w.disallowed_total) ?? 0;
  const carriedIn = num(w.carried_in) ?? 0;
  if (total === 0 && carriedIn === 0) {
    return (
      <Section title="Wash sales" right={<RuleTip rule={RULES.washSale} why={washWhy(w)} />}>
        <p className="card-sub">None in the captured trades.</p>
      </Section>
    );
  }
  const open = num(w.deferred_into_open_basis) ?? 0;
  const next = num(w.deferred_into_next_year) ?? 0;
  const lost = num(w.disallowed_by_retirement) ?? 0;
  const why = washWhy(w);
  return (
    <Section
      title="Wash sales"
      subtitle={
        w.identity === "broad" ? "Counting similar funds as identical" : "Counting the same symbol as identical"
      }
    >
      <ul className="rows">
        <Row
          label="Loss disallowed"
          hint={plural(w.pairs_affected ?? 0, "sale")}
          extra={<RuleTip rule={RULES.washSale} why={why} />}
          value={dollars(w.disallowed_total)}
        />
        {open > 0 && (
          <Row
            label="Of it, in shares still held"
            hint="Deducted when they are sold"
            value={dollars(w.deferred_into_open_basis)}
          />
        )}
        {next > 0 && <Row label="Of it, in shares bought next year" value={dollars(w.deferred_into_next_year)} />}
        {lost > 0 && (
          <Row
            label="Of it, lost in a retirement account"
            hint="Rev. Rul. 2008-5"
            value={dollars(w.disallowed_by_retirement)}
          />
        )}
        {carriedIn > 0 && (
          <Row
            label="Carried in from last year's wash sales"
            hint="Raised the basis of shares sold this year"
            value={dollars(w.carried_in)}
          />
        )}
      </ul>
    </Section>
  );
}
