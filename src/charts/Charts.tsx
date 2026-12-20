// The charts: hand-drawn SVG, no library, so nothing to load and nothing the
// page's policy has to allow. Every point a person can ask about is a button
// at least 44 px wide over the drawing: tapping, hovering or focusing it
// shows its tooltip, Escape hides it, and the button's accessible name says
// the same figures in words (so the tooltip itself is not announced again).

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

const USD = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const usd = (n: number) => USD.format(n);

/** Which point's tooltip shows: tap to pin, hover and focus to peek, Escape to hide. */
export function useTip(initial: number | null = null) {
  const [pinned, setPinned] = useState<number | null>(initial);
  const [peek, setPeek] = useState<number | null>(null);
  const shown = peek ?? pinned;
  const handlers = (i: number) => ({
    onClick: () => setPinned((p) => (p === i ? null : i)),
    onPointerEnter: (e: PointerEvent) => e.pointerType === "mouse" && setPeek(i),
    onPointerLeave: () => setPeek(null),
    onFocus: () => setPeek(i),
    onBlur: () => setPeek(null),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== "Escape" || shown === null) return;
      // This Escape is the tooltip's: a sheet around the chart stays open.
      e.preventDefault();
      setPeek(null);
      setPinned(null);
    },
    "aria-pressed": pinned === i,
  });
  return { shown, handlers };
}

/**
 * The chart's drawn width in CSS pixels, so the drawing is laid out for its
 * real size (text stays at its own size) instead of being scaled up or down.
 */
export function useWidth(fallback = 340) {
  const ref = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(([e]) => {
      const w = Math.round(e?.contentRect.width ?? 0);
      if (w > 0) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

export function Tip({ x, children }: { x: number; children: ReactNode }) {
  // x is a fraction of the width; the tip stays inside the chart's edges.
  const side = x < 0.3 ? "left" : x > 0.7 ? "right" : "center";
  return (
    <div className={`chart-tip chart-tip-${side}`} style={{ left: `${x * 100}%` }} aria-hidden="true">
      {children}
    </div>
  );
}

/**
 * Total tax against what has been paid, as one bar: when paid covers the
 * tax, the part over it is the refund (green); when it does not, the part
 * still to pay is red.
 */
export function PaidTrack({ tax, paid }: { tax: number; paid: number }) {
  const whole = Math.max(tax, paid, 1);
  const covered = Math.min(tax, paid);
  const over = paid - tax;
  return (
    <div className="track-wrap">
      <div
        className="track"
        role="img"
        aria-label={
          over >= 0
            ? `Paid ${usd(paid)} against ${usd(tax)} of tax: ${usd(over)} over`
            : `Paid ${usd(paid)} of ${usd(tax)} in tax: ${usd(-over)} still to pay`
        }
      >
        <span className="track-base" style={{ width: `${(covered / whole) * 100}%` }} />
        {over > 0 && <span className="track-over" style={{ width: `${(over / whole) * 100}%` }} />}
        {over < 0 && <span className="track-short" style={{ width: `${(-over / whole) * 100}%` }} />}
      </div>
    </div>
  );
}

export interface CumulativePoint {
  /** Short axis label: "Apr". */
  label: string;
  /** Long label for the tooltip: "Apr 15, 2026". */
  date: string;
  required: number;
  credited: number;
}

/** What has been paid against what the safe harbor needs, by each due date. */
export function CumulativeChart({ points, title }: { points: CumulativePoint[]; title: string }) {
  const { shown, handlers } = useTip(null);
  const [ref, W] = useWidth();
  if (points.length === 0) return null;
  const H = 160;
  const top = 14;
  const bottom = 26;
  const max = Math.max(...points.flatMap((p) => [p.required, p.credited]), 1) * 1.08;
  const n = points.length;
  const px = (i: number) => (n === 1 ? W / 2 : 20 + (i * (W - 40)) / (n - 1));
  const py = (v: number) => H - bottom - (v / max) * (H - top - bottom);
  const line = (k: "required" | "credited") => points.map((p, i) => `${i ? "L" : "M"}${px(i)},${py(p[k])}`).join(" ");
  const area = `${line("credited")} L${px(n - 1)},${H - bottom} L${px(0)},${H - bottom} Z`;
  const grid = [0, max / 2 / 1.08, max / 1.08];
  return (
    <figure className="chart" aria-label={title} ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="chart-svg" aria-hidden="true">
        {grid.map((v, i) => (
          <line key={i} x1="8" x2={W - 8} y1={py(v)} y2={py(v)} className="chart-grid" />
        ))}
        <path d={area} className="chart-area" />
        <path d={line("required")} className="chart-line-2" />
        <path d={line("credited")} className="chart-line" />
        {shown !== null && <line x1={px(shown)} x2={px(shown)} y1={top - 6} y2={H - bottom} className="chart-cursor" />}
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={px(i)} cy={py(p.credited)} r={shown === i ? 5 : 3.5} className="chart-dot" />
            <text x={px(i)} y={H - 6} textAnchor="middle" className="chart-axis">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
      <div className="chart-hits">
        {points.map((p, i) => (
          <button
            key={i}
            type="button"
            className="chart-hit"
            style={{ left: `${(px(i) / W) * 100}%` }}
            aria-label={`${p.date}: paid ${usd(p.credited)}, required ${usd(p.required)}`}
            {...handlers(i)}
          />
        ))}
      </div>
      {shown !== null && points[shown] && (
        <Tip x={px(shown) / W}>
          <b>{points[shown].date}</b>
          <span>
            Paid <b>{usd(points[shown].credited)}</b>
          </span>
          <span>Required {usd(points[shown].required)}</span>
        </Tip>
      )}
      <figcaption className="chart-legend">
        <span>
          <i className="key key-line" /> Paid
        </span>
        <span>
          <i className="key key-dash" /> Required for the safe harbor
        </span>
      </figcaption>
    </figure>
  );
}

export interface Band {
  rate: string;
  from: number;
  /** Null for the open-ended top bracket. */
  to: number | null;
}

/**
 * The ordinary brackets the income reaches, with a marker where taxable
 * income sits. Its tooltip (open to begin with) says the bracket and the
 * room left in it; the open-ended top bracket has no room to speak of, so
 * it says only that it is the top one.
 */
export function BracketChart({ bands, at, title }: { bands: Band[]; at: number; title: string }) {
  const { shown, handlers } = useTip(0);
  const [ref, W] = useWidth();
  if (bands.length === 0) return null;
  const top = bands[bands.length - 1]!;
  // An open-ended top bracket is drawn a little past the marker (or past
  // its own start, whichever is further), so it has some width to show.
  const end = top.to ?? Math.max(at * 1.15, top.from * 1.25, 1);
  const x = (v: number) => 4 + (Math.min(v, end) / end) * (W - 8);
  const toOf = (b: Band) => b.to ?? end;
  const current = bands.find((b) => at >= b.from && (b.to === null || at <= b.to)) ?? top;
  const room = current.to === null ? null : Math.max(0, current.to - at);
  const words =
    room === null
      ? `${usd(at)} of ordinary income, in the ${current.rate} bracket, the top one`
      : `${usd(at)} of ordinary income, in the ${current.rate} bracket, with ${usd(room)} left in it`;
  return (
    <figure className="chart" aria-label={title} ref={ref}>
      <div className="chart-space" />
      <svg viewBox={`0 0 ${W} 64`} width={W} height={64} className="chart-svg" aria-hidden="true">
        {bands.map((b, i) => (
          <g key={b.rate}>
            <rect
              x={x(b.from) + 1}
              y="14"
              width={Math.max(2, x(toOf(b)) - x(b.from) - 2)}
              height="22"
              rx="5"
              className="chart-band"
              style={{ opacity: 0.22 + (0.6 * (i + 1)) / bands.length }}
            />
            <text x={(x(b.from) + x(toOf(b))) / 2} y="52" textAnchor="middle" className="chart-axis">
              {b.rate}
            </text>
          </g>
        ))}
        <line x1={x(at)} x2={x(at)} y1="6" y2="42" className="chart-marker" />
        <circle cx={x(at)} cy="6" r="4" className="chart-marker-dot" />
      </svg>
      <div className="chart-scale">
        <span>{usd(0)}</span>
        {top.to !== null && <span>{usd(end)}</span>}
      </div>
      <div className="chart-hits">
        <button
          type="button"
          className="chart-hit chart-hit-wide"
          aria-label={words}
          {...handlers(0)}
        />
      </div>
      {shown === 0 && (
        <Tip x={x(at) / W}>
          <span>
            <b>{usd(at)}</b> in the {current.rate} bracket
          </span>
          <span>{room === null ? "The top bracket" : `${usd(room)} left before the next`}</span>
        </Tip>
      )}
    </figure>
  );
}

/** Values side by side as horizontal bars, each labelled with its amount. */
export function BarList({ items, title }: { items: { label: string; value: number; hint?: string }[]; title: string }) {
  const max = Math.max(...items.map((i) => Math.abs(i.value)), 1);
  return (
    <figure className="chart barlist" aria-label={title}>
      <ul>
        {items.map((i) => (
          <li key={i.label}>
            <span className="barlist-label">
              {i.label}
              {i.hint && <small>{i.hint}</small>}
            </span>
            <span className="barlist-value">{usd(i.value)}</span>
            <span className="barlist-track" aria-hidden="true">
              <span className={i.value < 0 ? "neg" : undefined} style={{ width: `${(Math.abs(i.value) / max) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
