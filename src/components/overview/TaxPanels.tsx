// Ported from the predecessor's frontend (src/components/TaxPanels.tsx). The
// filing-status split ladders are not ported yet: they need the engine's
// split comparison.
//
// The Overview's tax-explanation panels: the bracket ladder, the next-dollar
// (asset-location) rates. The carryovers moved to the Trading and Rental
// screens, each beside the rule it follows. Split from
// OverviewDashboard so the seasonal view keeps its own job and these panels
// stay reusable. Every tax SENTENCE rendered here is engine prose quoted
// verbatim (#46 lesson) or structural labeling — the UI lays figures out; it
// never derives or restates a tax rule the engine owns.

import type { BracketBand, EffectiveRate, Estimate, NextDollar } from "../../types";
import { Row } from "./panels";
import { InfoTip, Section, usd } from "./ui";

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
