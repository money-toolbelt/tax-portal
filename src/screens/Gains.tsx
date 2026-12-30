// Trading: the year's sales apart from wages. What is still estimated until
// the 1099-Bs arrive, the gains by month, each brokerage's short- and
// long-term results, wash sales, splits, sales by book and symbol, capital
// loss carryovers, how the net is taxed and the net investment income tax.
// Each rule carries its guidance behind a RuleTip.

import { Bars } from "../shell/icons";
import { BarList } from "../charts/Charts";
import { MonthChart, type MonthPoint } from "../charts/Months";
import { SalesByBook } from "../components/gains/Sales";
import { Row } from "../components/overview/panels";
import { RuleTip } from "../components/RuleTip";
import type { TrailCtx } from "../components/overview/FigureTrailTip";
import { Section } from "../components/overview/ui";
import "../components/overview/overview.css";
import { State } from "../components/ui";
import type { EstimateState } from "../estimate/compute";
import { day, dollars, num } from "../estimate/summary";
import { RULES } from "../rules/catalog";
import type { Estimate, Money, RealizedBook, RealizedMonth } from "../types";
import { asOfLine, PageHead, WithEstimate } from "./common";

export function Gains({ estimate }: { estimate: EstimateState }) {
  return (
    <WithEstimate estimate={estimate}>
      {(est) => {
        const trails: TrailCtx = { provenance: est.provenance, decisions: undefined, focus: null };
        const c = est.income?.capital;
        const any = [c?.short_term_net, c?.long_term_net, c?.net_total, c?.capital_gain_distributions].some(
          (m) => (num(m) ?? 0) !== 0,
        );
        return (
          <>
            <PageHead title="Trading" overline={asOfLine(est)} />
            {any || est.realized?.by_month ? (
              <>
                <StillEstimated est={est} />
                <GainsByMonth est={est} />
                <ByBrokerage est={est} />
                <WashSalesCard est={est} />
                <SplitsCard est={est} />
                <SalesCard est={est} />
                {any && <CapitalCard est={est} trails={trails} />}
                {any && <RatesCard est={est} />}
              </>
            ) : (
              <State icon={<Bars size={22} />} title={`No capital gains or losses in ${est.tax_year}`}>
                <p>Sales and fund distributions show here once the scenario has them.</p>
              </State>
            )}
            <CarryoversCard est={est} trails={trails} />
            <NiitCard est={est} />
          </>
        );
      }}
    </WithEstimate>
  );
}

const MONTH = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const MONTH_YEAR = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/** The engine's months as the chart draws them; months after the as-of date are marked as still to come. */
export function monthPoints(months: RealizedMonth[], asOf: string): MonthPoint[] {
  return months.map((m) => {
    const d = new Date(`${m.month}-01T00:00:00Z`);
    return {
      label: MONTH.format(d),
      name: MONTH_YEAR.format(d),
      short: Number.parseFloat(m.short_term) || 0,
      long: Number.parseFloat(m.long_term) || 0,
      wash: Number.parseFloat(m.wash_disallowed) || 0,
      future: m.month > asOf.slice(0, 7),
    };
  });
}

/** The scenario's net by holding period: what the page can show without the engine's months. */
function ByTerm({ est }: { est: Estimate }) {
  const c = est.income?.capital;
  return (
    <BarList
      title="Net gains by holding period"
      items={[
        { label: "Short-term", hint: "Taxed as ordinary income", value: num(c?.short_term_net) ?? 0 },
        { label: "Long-term", hint: "Taxed at capital-gain rates", value: num(c?.long_term_net) ?? 0 },
      ]}
    />
  );
}

const zero = (v: string) => (Number.parseFloat(v) || 0) === 0;

/** No sale in the year: every month is zero, and no book lists a sale (a
 *  break-even sale, or a gain and a loss that cancel, still has proceeds). */
function noSales(months: RealizedMonth[], books?: RealizedBook[]): boolean {
  if (!months.every((m) => [m.short_term, m.long_term, m.wash_disallowed].every(zero))) return false;
  const blocks = (books ?? []).flatMap((b) => [b.short_term, b.long_term, b.section_1256]);
  return blocks.every((x) => !x || [x.proceeds, x.cost_basis, x.gain, x.wash_disallowed, x.loss_deferred].every(zero));
}

function GainsByMonth({ est }: { est: Estimate }) {
  const r = est.realized;
  const months = r?.by_month;
  const books = (r?.books ?? []).map((b) => b.label);
  const head = (text: string) => (
    <div className="panel-head">
      <h2 id="gains-chart-title">Gains by month</h2>
      <p>{text}</p>
    </div>
  );
  let body;
  if (!r) {
    body = (
      <>
        {head("The year's net results by holding period, from the scenario.")}
        <p className="chart-note" data-testid="months-none">
          <b>No trades captured for {est.tax_year}</b>
          Gains by month come from a brokerage&apos;s trades in the data root. The scenario&apos;s figures carry no
          dates.
        </p>
        <ByTerm est={est} />
      </>
    );
  } else if (!months) {
    body = (
      <>
        {head("The year's net results by holding period, from the scenario.")}
        <p className="chart-note" data-testid="months-missing">
          <b>Not split by month</b>
          The engine that computed this estimate reports the realized gains for the year, not month by month.
        </p>
        <ByTerm est={est} />
      </>
    );
  } else if (noSales(months, r.breakdown)) {
    body = (
      <>
        {head(`From the trades captured at ${books.join(", ") || "the brokerages"}.`)}
        <p className="chart-note" data-testid="months-zero">
          <b>No sales in {est.tax_year} so far</b>
          Each month&apos;s short- and long-term gains show here once the captured trades hold a sale.
        </p>
      </>
    );
  } else {
    body = (
      <>
        {head(`From the trades captured at ${books.join(", ") || "the brokerages"}. Tap a month for its figures.`)}
        <MonthChart months={monthPoints(months, est.as_of ?? "")} title={`Realized gains by month, ${est.tax_year}`} />
      </>
    );
  }
  return (
    <section className="panel" aria-labelledby="gains-chart-title">
      {body}
    </section>
  );
}

function SalesCard({ est }: { est: Estimate }) {
  const books = est.realized?.breakdown;
  if (!books || books.length === 0) return null;
  return (
    <Section title="Sales by account and symbol" subtitle="Form 8949's columns, from the captured trades">
      <SalesByBook books={books} />
    </Section>
  );
}

function CapitalCard({ est, trails }: { est: Estimate; trails: TrailCtx }) {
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
              paths={["short_term_gains"]}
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
              paths={["long_term_gains"]}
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

function RatesCard({ est }: { est: Estimate }) {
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

const m = (amount?: string): Money | undefined => (amount === undefined ? undefined : { amount });
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The day the year's Forms 1099-B are due to the taxpayer: February 15 of
 *  the next year (IRC § 6045(b)). */
export const due1099B = (year: number) => `${year + 1}-02-15`;

/** What is still estimated: everything until the 1099-Bs arrive, and the
 *  sales the captured trades could not settle on their own. */
export function StillEstimated({ est }: { est: Estimate }) {
  const r = est.realized;
  const due = due1099B(est.tax_year);
  const before = (est.as_of ?? "") < due;
  const books = (r?.books ?? []).map((b) => b.label);
  const from = books.length > 0 ? `the trades ${books.join(" and ")} show day by day` : "the scenario's figures";
  const open: string[] = [];
  if ((r?.unmatched_closes ?? 0) > 0) {
    open.push(
      `${plural(r?.unmatched_closes ?? 0, "sale")} with no purchase found in the captured trades, so no basis yet`,
    );
  }
  if ((r?.unresolved_option_lots ?? 0) > 0) {
    open.push(`${plural(r?.unresolved_option_lots ?? 0, "option lot")} still open, whose outcome is not known yet`);
  }
  if ((num(r?.wash_sales?.deferred_into_next_year) ?? 0) > 0) {
    open.push(`${dollars(r?.wash_sales?.deferred_into_next_year)} of loss washed by purchases early next year`);
  }
  return (
    <div className={`callout${before ? " callout-warn" : ""} estimated`} data-testid="trading-estimated">
      <p className="estimated-head">
        <b>{before ? "Estimated until the 1099-Bs arrive" : "Check these against the 1099-Bs"}</b>
        <RuleTip
          rule={RULES.form1099b}
          why={
            before
              ? `As of ${day(est.as_of)}, worked out from ${from}. The 1099-Bs are due by ${day(due)}.`
              : `The 1099-Bs were due by ${day(due)}. Where one differs, the 1099-B is what the return uses.`
          }
        />
      </p>
      <p>
        {before
          ? `These figures are worked out from ${from}. Each brokerage sends Form 1099-B by ${day(due)}; its proceeds, basis and wash sales are what the return uses, and they can differ.`
          : `The 1099-Bs were due by ${day(due)}. Where one differs from these figures, the 1099-B is what the return uses.`}
      </p>
      {open.length > 0 && (
        <ul className="estimated-open" aria-label="Not settled yet">
          {open.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Each brokerage's short- and long-term results, its § 1256 contracts and
 *  the loss its wash sales disallowed. */
function ByBrokerage({ est }: { est: Estimate }) {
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
  const wash = ["short_term", "long_term", "section_1256"]
    .map((k) => b[k as "short_term"]?.wash_disallowed)
    .reduce((a, v) => a + (Number.parseFloat(v ?? "0") || 0), 0);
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
            extra={
              <RuleTip
                rule={RULES.washSale}
                why={`${dollars({ amount: String(wash) })} of loss on ${b.label}'s sales was disallowed because the same shares were bought within 30 days before or after the sale.`}
              />
            }
            value={dollars({ amount: String(wash) })}
          />
        )}
      </ul>
    </div>
  );
}

/** The year's § 1091 pass: what was disallowed, and where the loss went. */
function WashSalesCard({ est }: { est: Estimate }) {
  const w = est.realized?.wash_sales;
  if (!w) return null;
  const total = num(w.disallowed_total) ?? 0;
  const carriedIn = num(w.carried_in) ?? 0;
  if (total === 0 && carriedIn === 0) {
    return (
      <Section
        title="Wash sales"
        right={
          <RuleTip
            rule={RULES.washSale}
            why="No loss in the captured trades was followed or preceded by a purchase of the same shares within 30 days."
          />
        }
      >
        <p className="card-sub">None in the captured trades.</p>
      </Section>
    );
  }
  const open = num(w.deferred_into_open_basis) ?? 0;
  const next = num(w.deferred_into_next_year) ?? 0;
  const lost = num(w.disallowed_by_retirement) ?? 0;
  const why =
    `${dollars(w.disallowed_total)} of loss on ${plural(w.pairs_affected ?? 0, "sale")} was disallowed.` +
    (open > 0
      ? ` ${dollars(w.deferred_into_open_basis)} of it is in the basis of shares still held, and comes back when they are sold.`
      : "") +
    (next > 0 ? ` ${dollars(w.deferred_into_next_year)} moved into shares bought early next year.` : "") +
    (lost > 0
      ? ` ${dollars(w.disallowed_by_retirement)} was washed by purchases in a retirement account and is lost.`
      : "") +
    (open === 0 && next === 0 && lost === 0 && total > 0
      ? " The replacement shares were sold within the year, so the loss already counts in this year's gains."
      : "");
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

/** The splits the engine applied to the books' shares. */
function SplitsCard({ est }: { est: Estimate }) {
  const splits = est.realized?.splits;
  if (!splits || splits.length === 0) return null;
  return (
    <Section title="Splits" subtitle="Applied to the shares before any sale after them">
      <ul className="rows" aria-label="Splits">
        {splits.map((s, i) => {
          const ratio = s.ratio ? `${s.ratio.new}-for-${s.ratio.old}` : "Ratio unknown";
          const after =
            s.ratio && s.held_before ? (Number.parseFloat(s.held_before) * s.ratio.new) / s.ratio.old : null;
          const cash = num(s.cash_in_lieu) ?? 0;
          const why =
            `${s.symbol}${s.from_symbol ? ` (was ${s.from_symbol})` : ""} split ${ratio} on ${day(s.date)}` +
            (s.held_before && after !== null
              ? `: ${s.held_before} shares became ${after}, with the same total basis and purchase dates.`
              : ".") +
            (cash > 0 ? ` ${dollars(s.cash_in_lieu)} paid for a fractional share counts as a sale of it.` : "") +
            (s.ratio_derived ? " The ratio was worked out from the share counts." : "") +
            ((s.problems ?? []).length > 0 ? ` Not settled: ${(s.problems ?? []).join("; ")}.` : "");
          return (
            <Row
              key={`${s.book}-${s.symbol}-${s.date}-${i}`}
              label={`${s.symbol}, ${ratio}`}
              hint={`${s.label}, ${day(s.date)}`}
              extra={<RuleTip rule={RULES.split} why={why} />}
              value={cash > 0 ? `${dollars(s.cash_in_lieu)} cash` : "Not taxed"}
            />
          );
        })}
      </ul>
    </Section>
  );
}

/** Capital losses carried in from last year and out to next year. */
function CarryoversCard({ est, trails }: { est: Estimate; trails: TrailCtx }) {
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
  const inPaths = ["short_term_loss_carryforward", "long_term_loss_carryforward"];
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
