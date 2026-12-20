// The year's sales by book, then by symbol: proceeds, basis, gain, the loss
// a wash sale disallowed, and a disallowed loss carried into the shares'
// basis. A phone shows each symbol's sales as a stacked row; from 900 px the
// book is one table.

import { useMedia } from "../../shell/useMedia";
import type { RealizedBook, SalesBlock, SalesByTerm } from "../../types";

const WHOLE = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const n = (s: string) => Number.parseFloat(s) || 0;
const money = (s: string) => {
  const v = n(s);
  return v < 0 ? `−${WHOLE.format(-v)}` : WHOLE.format(v);
};

const TERMS = [
  ["short_term", "Short-term"],
  ["long_term", "Long-term"],
  ["section_1256", "§ 1256, 60/40"],
] as const;

interface Line {
  key: string;
  name: string;
  term: string;
  /** For § 1256: how its gain splits between the terms. */
  split?: string;
  sales: SalesBlock;
  total?: boolean;
}

const empty = (b: SalesBlock) =>
  [b.proceeds, b.cost_basis, b.gain, b.wash_disallowed, b.loss_deferred].every((v) => n(v) === 0);

function linesOf(name: string, part: SalesByTerm, key: string, total = false): Line[] {
  const out: Line[] = [];
  for (const [k, term] of TERMS) {
    const block = part[k];
    if (!block || empty(block)) continue;
    const split =
      k === "section_1256" && part.section_1256
        ? `${money(part.section_1256.long_term_gain)} long, ${money(part.section_1256.short_term_gain)} short`
        : undefined;
    out.push({ key: `${key}:${k}`, name, term, split, sales: block, total });
  }
  return out;
}

const COLUMNS = [
  ["proceeds", "Proceeds"],
  ["cost_basis", "Basis"],
  ["gain", "Gain"],
  ["wash_disallowed", "Disallowed"],
  ["loss_deferred", "Deferred"],
] as const;

/** Disallowed and deferred are zero for most sales: a dash, not $0. */
const cell = (k: (typeof COLUMNS)[number][0], v: string) =>
  (k === "wash_disallowed" || k === "loss_deferred") && n(v) === 0 ? (
    <>
      <span className="sales-zero" aria-hidden="true">
        —
      </span>
      <span className="sr-only">None</span>
    </>
  ) : (
    money(v)
  );

export function SalesByBook({ books }: { books: RealizedBook[] }) {
  const wide = useMedia("(min-width: 900px)");
  return (
    <>
      {books.map((b) => {
        const lines = [
          ...b.symbols.flatMap((s) => linesOf(s.symbol, s, s.symbol)),
          ...(b.symbols.length > 1 ? linesOf("All symbols", b, "total", true) : []),
        ];
        return (
          <div className="sales-book" key={b.book}>
            <h3>{b.label}</h3>
            {wide ? <SalesTable label={b.label} lines={lines} /> : <SalesList label={b.label} lines={lines} />}
          </div>
        );
      })}
      <div className="sales-terms">
        <p>
          <b>Disallowed</b>: a loss the wash-sale rule does not allow, because the same shares were bought within 30
          days of the sale.
        </p>
        <p>
          <b>Deferred</b>: a disallowed loss carried into the basis of the shares bought back, already counted in their
          basis.
        </p>
      </div>
    </>
  );
}

function SalesTable({ label, lines }: { label: string; lines: Line[] }) {
  return (
    <table className="table sales-table" aria-label={`Sales at ${label}`}>
      <thead>
        <tr>
          <th scope="col">Symbol</th>
          <th scope="col">Term</th>
          {COLUMNS.map(([k, h]) => (
            <th scope="col" className="num" key={k}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {lines.map((l) => (
          <tr key={l.key} className={l.total ? "row-total" : undefined}>
            <th scope="row">{l.name}</th>
            <td className="sales-term">
              {l.term}
              {l.split && <small className="sales-split"> ({l.split})</small>}
            </td>
            {COLUMNS.map(([k]) => (
              <td className="num" key={k}>
                {cell(k, l.sales[k])}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SalesList({ label, lines }: { label: string; lines: Line[] }) {
  return (
    <ul className="sales-list" aria-label={`Sales at ${label}`}>
      {lines.map((l) => (
        <li key={l.key} className={`sales-item${l.total ? " sales-item-total" : ""}`}>
          <div className="sales-item-head">
            <span>{l.name}</span>
            <small>
              {l.term}
              {l.split && ` · ${l.split}`}
            </small>
          </div>
          <dl>
            {COLUMNS.map(([k, h]) => (
              <div key={k} style={{ display: "contents" }}>
                <dt>{h}</dt>
                <dd>{cell(k, l.sales[k])}</dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  );
}
