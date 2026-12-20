// Gains: the year's sales by month and by book and symbol, short- and
// long-term results, how the net is taxed, the net investment income tax,
// and the losses banked for later years.

import { Bars } from "../shell/icons";
import { BarList } from "../charts/Charts";
import { MonthChart, type MonthPoint } from "../charts/Months";
import { SalesByBook } from "../components/gains/Sales";
import { Row } from "../components/overview/panels";
import { BankedLosses } from "../components/overview/TaxPanels";
import { Section } from "../components/overview/ui";
import "../components/overview/overview.css";
import { State } from "../components/ui";
import type { EstimateState } from "../estimate/compute";
import { dollars, num } from "../estimate/summary";
import type { Estimate, RealizedBook, RealizedMonth } from "../types";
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
            {any || est.realized?.by_month ? (
              <>
                <GainsByMonth est={est} />
                <SalesCard est={est} />
                {any && <CapitalCard est={est} />}
                {any && <RatesCard est={est} />}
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
          Gains by month come from a brokerage&apos;s trades in the data root. The scenario&apos;s figures carry no dates.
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
