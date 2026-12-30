// Each brokerage's results on the Trading screen.

import { Row } from "../overview/panels";
import { Section } from "../overview/ui";
import { RuleTip } from "../RuleTip";
import { dollars } from "../../estimate/summary";
import { RULES } from "../../rules/catalog";
import { bookWashTotal, bookWashWhy } from "../../rules/why";
import type { Estimate, Money, RealizedBook } from "../../types";

const m = (amount?: string): Money | undefined => (amount === undefined ? undefined : { amount });

/** Each brokerage's short- and long-term results, its § 1256 contracts and
 *  the loss its wash sales disallowed. */
export function ByBrokerage({ est }: { est: Estimate }) {
  const books = est.realized?.breakdown;
  if (!books || books.length === 0) return null;
  return (
    <Section title="By brokerage" subtitle="From each brokerage's captured trades">
      {books.map((b) => (
        <BookRows key={b.book} b={b} />
      ))}
    </Section>
  );
}

/** A term with no sale in it: nothing to show for the book. */
const idle = (x: { proceeds: string; gain: string }) =>
  [x.proceeds, x.gain].every((v) => (Number.parseFloat(v) || 0) === 0);

function BookRows({ b }: { b: RealizedBook }) {
  const wash = bookWashTotal(b);
  const s = b.section_1256;
  return (
    <div className="book-rows" data-book={b.book}>
      <h3 className="card-subhead">{b.label}</h3>
      <ul className="rows" aria-label={`${b.label}: gains`}>
        {!idle(b.short_term) && (
          <Row
            label="Short-term"
            hint={`${dollars(m(b.short_term.proceeds))} of sales`}
            extra={
              <RuleTip
                rule={RULES.holdingPeriod}
                why={`${dollars(m(b.short_term.gain))} on shares held a year or less: ${dollars(m(b.short_term.proceeds))} of proceeds against ${dollars(m(b.short_term.cost_basis))} of basis.`}
              />
            }
            value={dollars(m(b.short_term.gain))}
          />
        )}
        {!idle(b.long_term) && (
          <Row
            label="Long-term"
            hint={`${dollars(m(b.long_term.proceeds))} of sales`}
            extra={
              <RuleTip
                rule={RULES.holdingPeriod}
                why={`${dollars(m(b.long_term.gain))} on shares held more than a year: ${dollars(m(b.long_term.proceeds))} of proceeds against ${dollars(m(b.long_term.cost_basis))} of basis.`}
              />
            }
            value={dollars(m(b.long_term.gain))}
          />
        )}
        {s && (
          <Row
            label="Section 1256 contracts"
            hint={`${dollars(m(s.long_term_gain))} long, ${dollars(m(s.short_term_gain))} short`}
            extra={
              <RuleTip
                rule={RULES.section1256}
                why={`${dollars(m(s.gain))} on futures and index options, split 60/40.`}
              />
            }
            value={dollars(m(s.gain))}
          />
        )}
        {wash !== 0 && (
          <Row
            label="Loss disallowed by wash sales"
            hint="Already in the gains above"
            extra={<RuleTip rule={RULES.washSale} why={bookWashWhy(b)} />}
            value={dollars({ amount: String(wash) })}
          />
        )}
      </ul>
    </div>
  );
}
