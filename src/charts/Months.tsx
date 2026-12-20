// The year's realized gains by month: short- and long-term side by side,
// gains above the zero line and losses below it, and a marker over a month
// with a loss disallowed as a wash sale. Long-term bars are hatched, so the
// two series differ by more than their colour; months after the estimate's
// as-of date have a dashed zero line, and their names say so. Twelve months need 12 targets of
// 44 px or more, so a narrow chart draws the year as two rows of six, on one
// scale; a wide one draws a single row.

import { Tip, usd, useTip, useWidth } from "./Charts";

export interface MonthPoint {
  /** "Mar". */
  label: string;
  /** "March 2026". */
  name: string;
  short: number;
  long: number;
  /** Loss disallowed on the month's sales (§ 1091). */
  wash: number;
  /** After the estimate's as-of date. */
  future: boolean;
}

/** The narrowest slot a month gets before the year wraps into two rows. */
const SLOT = 48;
const H = 132;
const TOP = 18;
const BOTTOM = 24;

const signed = (n: number) => (n < 0 ? `−${usd(-n)}` : usd(n));

export function monthWords(m: MonthPoint): string {
  const parts = [`short-term ${signed(m.short)}`, `long-term ${signed(m.long)}`];
  if (m.wash > 0) parts.push(`${usd(m.wash)} of loss disallowed as a wash sale`);
  return `${m.name}: ${parts.join(", ")}${m.future ? ", after the as-of date" : ""}`;
}

export function MonthChart({ months, title }: { months: MonthPoint[]; title: string }) {
  const { shown, handlers } = useTip(null);
  const [ref, W] = useWidth();
  if (months.length === 0) return null;
  const perRow = W >= SLOT * months.length ? months.length : Math.ceil(months.length / 2);
  const rows = Array.from({ length: Math.ceil(months.length / perRow) }, (_, r) => months.slice(r * perRow, (r + 1) * perRow));
  const values = months.flatMap((m) => [m.short, m.long]);
  const hi = Math.max(0, ...values);
  const lo = Math.min(0, ...values);
  const span = hi - lo || 1;
  const plot = H - TOP - BOTTOM;
  const py = (v: number) => TOP + ((hi - v) / span) * plot;
  const slot = W / perRow;
  const bar = Math.max(4, Math.min(14, slot * 0.24));
  const zero = py(0);
  const rect = (v: number, x: number, cls: string, fill?: string) =>
    v === 0 ? null : (
      <rect
        x={x}
        y={Math.min(py(v), zero)}
        width={bar}
        height={Math.max(1.5, Math.abs(py(v) - zero))}
        rx={2}
        className={cls}
        fill={fill}
      />
    );
  return (
    <figure className="chart months" aria-label={title} ref={ref}>
      {rows.map((row, r) => (
        <div className="months-row" key={r}>
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="chart-svg" aria-hidden="true">
            <defs>
              <pattern id={`hatch-${r}`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="4" height="4" className="hatch-bg" />
                <rect width="2" height="4" className="hatch-line" />
              </pattern>
            </defs>
            {hi > 0 && <line x1="0" x2={W} y1={TOP} y2={TOP} className="chart-grid" />}
            {row.map((m, j) => {
              const i = r * perRow + j;
              const cx = slot * (j + 0.5);
              return (
                <g key={m.label} className={shown === i ? "months-on" : undefined}>
                  {shown === i && <rect x={cx - slot / 2 + 2} y={4} width={slot - 4} height={H - 8} rx={8} className="months-shade" />}
                  {rect(m.short, cx - bar - 1, "bar-short")}
                  {rect(m.long, cx + 1, "bar-long", `url(#hatch-${r})`)}
                  {m.wash > 0 && <path d={`M${cx},${TOP - 13} l4,4.5 l-4,4.5 l-4,-4.5 Z`} className="mark-wash" />}
                  <text x={cx} y={H - 7} textAnchor="middle" className="chart-axis">
                    {m.label}
                  </text>
                </g>
              );
            })}
            {row.map((m, j) => (
              <line
                key={m.label}
                x1={slot * j}
                x2={slot * (j + 1)}
                y1={zero}
                y2={zero}
                className={m.future ? "chart-zero chart-zero-future" : "chart-zero"}
              />
            ))}
          </svg>
          <div className="chart-hits">
            {row.map((m, j) => {
              const i = r * perRow + j;
              return (
                <button
                  key={m.label}
                  type="button"
                  className="chart-hit"
                  style={{ left: `${((j + 0.5) * 100) / perRow}%`, width: `${100 / perRow}%` }}
                  aria-label={monthWords(m)}
                  {...handlers(i)}
                />
              );
            })}
          </div>
          {shown !== null && Math.floor(shown / perRow) === r && months[shown] && (
            <Tip x={((shown % perRow) + 0.5) / perRow}>
              <b>{months[shown].name}</b>
              <span>
                Short-term <b>{signed(months[shown].short)}</b>
              </span>
              <span>
                Long-term <b>{signed(months[shown].long)}</b>
              </span>
              {months[shown].wash > 0 && <span>Wash sale: {usd(months[shown].wash)} disallowed</span>}
              {months[shown].future && <span>After the as-of date</span>}
            </Tip>
          )}
        </div>
      ))}
      <figcaption className="chart-legend">
        <span>
          <i className="key key-sq key-short" /> Short-term
        </span>
        <span>
          <i className="key key-sq key-long" /> Long-term
        </span>
        {months.some((m) => m.wash > 0) && (
          <span>
            <i className="key key-wash" /> Wash sale
          </span>
        )}
        {months.some((m) => m.future) && (
          <span>
            <i className="key key-dash" /> After the as-of date
          </span>
        )}
      </figcaption>
    </figure>
  );
}
