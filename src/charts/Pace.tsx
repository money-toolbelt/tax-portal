// How payments kept pace with what the safe harbor needs, by due date: the
// engine's own cumulative figures, drawn as a line chart.

import { day, num } from "../estimate/summary";
import type { Estimate } from "../types";
import { CumulativeChart } from "./Charts";

const MONTH = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

export function PaceChart({ est }: { est: Estimate }) {
  const rows = est.safe_harbor?.schedule ?? [];
  const points = rows.flatMap((r) =>
    r.due && r.cumulative_required && r.cumulative_credited
      ? [
          {
            label: MONTH.format(new Date(`${r.due}T00:00:00Z`)),
            date: day(r.due),
            required: num(r.cumulative_required) ?? 0,
            credited: num(r.cumulative_credited) ?? 0,
          },
        ]
      : [],
  );
  if (points.length < 2) return null;
  return (
    <section className="panel" aria-labelledby="pace-title">
      <div className="panel-head">
        <h2 id="pace-title">Paid against required</h2>
        <p>Counted from the start of the year, at each due date. Tap a date for its figures.</p>
      </div>
      <CumulativeChart points={points} title="Paid against required, by due date" />
    </section>
  );
}

