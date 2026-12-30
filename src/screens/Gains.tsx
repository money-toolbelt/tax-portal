// Trading: the year's sales apart from wages. What is still estimated until
// the 1099-Bs arrive, the gains by month, each brokerage's short- and
// long-term results, wash sales, splits, sales by book and symbol, capital
// loss carryovers, how the net is taxed and the net investment income tax.
// Each rule carries its guidance behind a RuleTip; the cards are in
// components/trading and their explanations in rules/why.

import { Bars } from "../shell/icons";
import { BarList } from "../charts/Charts";
import { MonthChart, type MonthPoint } from "../charts/Months";
import { SalesByBook } from "../components/gains/Sales";
import type { TrailCtx } from "../components/overview/FigureTrailTip";
import { Section } from "../components/overview/ui";
import "../components/overview/overview.css";
import { ByBrokerage } from "../components/trading/ByBrokerage";
import { CapitalCard, NiitCard, RatesCard } from "../components/trading/Capital";
import { CarryoversCard } from "../components/trading/Carryovers";
import { SplitsCard } from "../components/trading/Splits";
import { StillEstimated } from "../components/trading/StillEstimated";
import { WashSalesCard } from "../components/trading/WashSales";
import { State } from "../components/ui";
import type { EstimateState } from "../estimate/compute";
import { num } from "../estimate/summary";
import type { Estimate, RealizedBook, RealizedMonth } from "../types";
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
