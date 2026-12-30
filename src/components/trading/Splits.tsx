// The splits the engine applied, on the Trading screen.

import { Row } from "../overview/panels";
import { Section } from "../overview/ui";
import { RuleTip } from "../RuleTip";
import { day, dollars, num } from "../../estimate/summary";
import { RULES } from "../../rules/catalog";
import { splitRatio, splitWhy } from "../../rules/why";
import type { Estimate } from "../../types";

/** The splits the engine applied to the books' shares. */
export function SplitsCard({ est }: { est: Estimate }) {
  const splits = est.realized?.splits;
  if (!splits || splits.length === 0) return null;
  return (
    <Section title="Splits" subtitle="Applied to the shares before any sale after them">
      <ul className="rows" aria-label="Splits">
        {splits.map((s, i) => {
          const ratio = splitRatio(s);
          const cash = num(s.cash_in_lieu) ?? 0;
          return (
            <Row
              key={`${s.book}-${s.symbol}-${s.date}-${i}`}
              label={`${s.symbol}, ${ratio}`}
              hint={`${s.label}, ${day(s.date)}`}
              extra={<RuleTip rule={RULES.split} why={splitWhy(s)} />}
              value={cash > 0 ? `${dollars(s.cash_in_lieu)} cash` : "Not taxed"}
            />
          );
        })}
      </ul>
    </Section>
  );
}
