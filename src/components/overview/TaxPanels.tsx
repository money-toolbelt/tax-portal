// Ported from the predecessor's frontend (src/components/TaxPanels.tsx). The
// filing-status split ladders are not ported yet: they need the engine's
// split comparison.
//
// The Overview's tax-explanation panels: the bracket ladder, the next-dollar
// (asset-location) rates, and the carryovers story. Split from
// OverviewDashboard so the seasonal view keeps its own job and these panels
// stay reusable. Every tax SENTENCE rendered here is engine prose quoted
// verbatim (#46 lesson) or structural labeling — the UI lays figures out; it
// never derives or restates a tax rule the engine owns.

import type { BracketBand, EffectiveRate, Estimate, NextDollar } from "../../types";
import { FigureTrailTip, type TrailCtx } from "./FigureTrailTip";
import { Row } from "./panels";
import { InfoTip, num, Section, usd, USD } from "./ui";

/** One bracket's range, from the engine's from/up_to money nodes. */
function rangeOf(b: BracketBand): string {
  return b.up_to ? `${usd(b.from)} – ${usd(b.up_to)}` : `over ${usd(b.from)}`;
}

// The ordinary bracket ladder: how the liability accumulates bracket by
// bracket (the engine guarantees the rows sum to the ordinary tax), with the
// marginal/effective rates under it. Rate strings arrive engine-formatted.
export function TaxBracketsCard({
  tax,
  effective,
}: {
  tax?: Estimate["tax"];
  effective?: EffectiveRate;
}) {
  const bands = tax?.ordinary_bands ?? [];
  if (bands.length === 0) return null;
  const marginal = tax?.marginal_ordinary_rate;
  return (
    <Section
      title="Tax brackets"
      subtitle="How the ordinary tax adds up: each bracket's slice of income and the tax on it"
    >
      <table role="table" className="table stack" aria-label="Ordinary bracket ladder">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">Rate</th>
            <th role="columnheader" scope="col">Bracket</th>
            <th role="columnheader" scope="col" className="num">
              Income in it
            </th>
            <th role="columnheader" scope="col" className="num">
              Tax
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {bands.map((b, i) => (
            <tr role="row" key={i}>
              <td role="cell">{b.rate}</td>
              <td role="cell" data-label="Bracket">{rangeOf(b)}</td>
              <td role="cell" className="num" data-label="Income in it">
                {usd(b.income)}
              </td>
              <td role="cell" className="num" data-label="Tax">
                {usd(b.tax)}
              </td>
            </tr>
          ))}
          <tr role="row" className="row-total">
            <td role="cell" colSpan={3}>Ordinary tax</td>
            <td role="cell" className="num" data-label="Total">
              {usd(tax?.ordinary)}
            </td>
          </tr>
        </tbody>
      </table>
      <p className="card-sub">
        {marginal ? `Marginal ${marginal} on the last ordinary dollar` : ""}
        {marginal && effective?.on_agi ? " · " : ""}
        {effective?.on_agi ? `effective ${effective.on_agi} of AGI` : ""}
        {effective?.on_taxable ? ` (${effective.on_taxable} of taxable income)` : ""}
      </p>
    </Section>
  );
}


// Next-dollar rates by income character — the asset-location numbers. Labels,
// notes, and the method line are ENGINE prose rendered verbatim.
export function NextDollarCard({ nd }: { nd?: NextDollar }) {
  const rates = nd?.rates ?? [];
  if (rates.length === 0) return null;
  return (
    <Section
      title="Next dollar"
      subtitle={`What another ${usd(nd?.probe)} of each kind of income would cost in tax`}
      right={nd?.method ? <InfoTip label="How these rates are computed">{nd.method}</InfoTip> : undefined}
    >
      <ul className="rows" aria-label="Next-dollar rates by income character">
        {rates.map((r) => (
          <Row
            key={r.character}
            label={r.label}
            extra={r.note && <InfoTip label={`About ${r.label}`}>{r.note}</InfoTip>}
            value={r.rate}
            valueHint={usd(r.tax_on_probe)}
          />
        ))}
      </ul>
    </Section>
  );
}

// Losses that don't help THIS year but bank as deferred deductions for future
// years, told as a STORY, not a bare figure: where each bucket came from, what
// this year added or consumed, what carries out, and what releases it. Two
// buckets that never mix — the suspended §469 passive rental loss and the
// capital-loss carryovers, split by character. The income bar deliberately
// drops losses, so this is where they surface. Renders nothing when there is
// nothing banked (a rental GAIN year with no suspended balance at either end
// is not a carryover and stays out) and no disposition to report.
export function BankedLosses({
  income,
  warnings,
  trails,
}: {
  income?: Estimate["income"];
  warnings?: Estimate["warnings"];
  /** The figure-trail context; the carried-in figures get their tips. */
  trails?: TrailCtx;
}) {
  const p = income?.passive;
  const c = income?.capital;
  // The sale caveat is quoted from the ENGINE's warning verbatim (it owns the
  // figures, the abs() signs, and the "understates/overstates" direction) —
  // paraphrasing a tax caveat here is how the two copies drift.
  const saleNote = warnings?.find(
    (w) =>
      w.code === "rental_sale_1250" ||
      w.code === "rental_sale_1231_loss" ||
      w.code === "rental_sale_no_gain_no_loss",
  )?.message;
  const disposed = p?.disposed === true;

  // The passive flow: shown only when something is actually BANKED at either
  // end of the year — a suspended balance carried in or carried out.
  const palIn = num(p?.prior_suspended) ?? 0;
  const palRental = num(p?.rental_net) ?? 0;
  const palAllowed = num(p?.allowed) ?? 0;
  const palOut = num(p?.suspended_carryforward) ?? 0;
  const hasPassive = palIn > 0 || palOut > 0;

  // The capital flow, per character: applied against this year's gains →
  // carrying out. `deductible` joins the gate: a fresh net loss absorbed
  // entirely by the ordinary-income deduction is still worth reporting.
  const stApplied = num(c?.short_term_carryforward_applied) ?? 0;
  const ltApplied = num(c?.long_term_carryforward_applied) ?? 0;
  const stOut = num(c?.short_term_carryforward_to_next_year) ?? 0;
  const ltOut = num(c?.long_term_carryforward_to_next_year) ?? 0;
  const deductible = num(c?.deductible_loss) ?? 0;
  const hasCapital =
    stApplied > 0 || ltApplied > 0 || stOut > 0 || ltOut > 0 || deductible > 0;

  if (!hasPassive && !hasCapital && !disposed) return null;
  const totalBanked = palOut + stOut + ltOut;

  return (
    <Section
      title="Carryovers banked for future years"
      subtitle="Two separate buckets: passive losses wait for passive income or the sale; capital losses net against gains"
    >
      {disposed && (
        <p className="card-sub">
          Rental disposed this year (§469(g)) — its suspended passive losses released in
          full against income.
          {saleNote ? ` Sale: ${saleNote}.` : ""}
        </p>
      )}
      {hasPassive && (
        <>
          <div className="subhead-row">
            <h3 className="card-subhead">Suspended passive loss (§469) — rental activity</h3>
            <InfoTip label="When this releases">
              Releases against future passive income, or in full in the year the
              activity is sold in a taxable sale (§469(g)).
            </InfoTip>
          </div>
          <table role="table" className="table stack" aria-label="Passive-loss flow">
            <tbody role="rowgroup">
              <tr role="row">
                <td role="cell">
                  Carried in from prior years (Form 8582)
                  {trails && <FigureTrailTip path="passive_loss_carryforward" ctx={trails} />}
                </td>
                <td role="cell" className="num">{USD.format(palIn)}</td>
              </tr>
              <tr role="row">
                <td role="cell">
                  This year&apos;s rental result{palRental < 0 ? " (a loss)" : ""} — from the
                  Schedule E worksheet
                </td>
                <td role="cell" className="num">{USD.format(palRental)}</td>
              </tr>
              {palAllowed !== 0 && (
                <tr role="row">
                  <td role="cell">Reached AGI this year (negative = a deducted loss)</td>
                  <td role="cell" className="num">{USD.format(palAllowed)}</td>
                </tr>
              )}
              <tr role="row" className="row-total">
                <td role="cell">Carrying forward</td>
                <td role="cell" className="num">{USD.format(palOut)}</td>
              </tr>
            </tbody>
          </table>
        </>
      )}
      {hasCapital && (
        <>
          <div className="subhead-row">
            <h3 className="card-subhead">Capital-loss carryovers — the brokerage side</h3>
            <InfoTip label="How the netting works">
              Character survives the carry: short-term nets against short-term first,
              long-term against long-term, then the remainders cross-net.
            </InfoTip>
          </div>
          <table role="table" className="table stack" aria-label="Capital-loss carryovers by character">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">Carryover</th>
                <th role="columnheader" scope="col" className="num">
                  Short-term
                </th>
                <th role="columnheader" scope="col" className="num">
                  Long-term
                </th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              <tr role="row">
                <td role="cell">
                  Prior-year carryover applied against this year&apos;s gains
                  {trails && (
                    <>
                      <FigureTrailTip path="short_term_loss_carryforward" ctx={trails} />
                      <FigureTrailTip path="long_term_loss_carryforward" ctx={trails} />
                    </>
                  )}
                </td>
                <td role="cell" className="num" data-label="Short-term">
                  {USD.format(stApplied)}
                </td>
                <td role="cell" className="num" data-label="Long-term">
                  {USD.format(ltApplied)}
                </td>
              </tr>
              <tr role="row" className="row-total">
                <td role="cell">Carrying to next year</td>
                <td role="cell" className="num" data-label="Short-term">
                  {USD.format(stOut)}
                </td>
                <td role="cell" className="num" data-label="Long-term">
                  {USD.format(ltOut)}
                </td>
              </tr>
            </tbody>
          </table>
          {deductible > 0 && (
            <p className="card-sub">
              {USD.format(deductible)} of net loss is deducted against ordinary income
              this year.
            </p>
          )}
        </>
      )}
      {totalBanked > 0 && (
        <p className="card-sub">
          <strong>Total banked: {USD.format(totalBanked)}</strong> — deferred deductions
          that lower future-year tax.
        </p>
      )}
    </Section>
  );
}
