// A figure's trail, behind an InfoTip — the GUI face of the figure ledger
// (docs/estimation.md "Figure provenance"). Every line is the DTO's own
// record rendered verbatim: the value, the source kind + ref, the rationale,
// the recorded date, the entries it replaced (newest first) and the
// decisions it follows from. A `pulled` stamp reads "machine: <provider> as
// of <date>". A figure with no trail renders NOTHING — the doctor already
// flags those (Overview "Data trail"), and an empty tip would be a
// placeholder for a feature the data doesn't exercise.

import { useEffect, useRef } from "react";
import type { Decision, FigureTrail, HistoryEntry, SourceEntry } from "../../types";
import { InfoTip } from "./ui";

/** What every trail tip on a view needs: the estimate's `provenance` map,
 *  the decisions ledger (to name a linked decision by its topic), and the
 *  figure path the user jumped to from the Decisions view, if any. */
export interface TrailCtx {
  provenance?: Record<string, FigureTrail>;
  decisions?: Decision[];
  focus?: string | null;
}

/** The DOM id of a figure's row in the Overview's "Input figures" list —
 *  the one anchor per path a "jump to figure" lands on. */
export function figureAnchorId(path: string): string {
  return `figure-${path.replace(/[^a-z0-9_]/gi, "-")}`;
}

/** The decisions behind a figure, linked from either side: those whose
 *  `figures` name the path, plus those the entry's `decisions` name — each
 *  once, in ledger order; an id the ledger does not carry is kept as a bare
 *  id so the link is never silently dropped. */
export function linkedDecisions(
  path: string,
  trail: FigureTrail | undefined,
  ledger: Decision[] | undefined,
): { id: string; topic?: string }[] {
  const fromEntry =
    trail && (trail.kind === "sourced" || trail.kind === "sourced-stale")
      ? (trail.decisions ?? [])
      : [];
  const out: { id: string; topic?: string }[] = [];
  for (const d of ledger ?? []) {
    if ((d.figures ?? []).includes(path) || fromEntry.includes(d.id)) {
      out.push({ id: d.id, topic: d.topic });
    }
  }
  for (const id of fromEntry) {
    if (!out.some((o) => o.id === id)) out.push({ id });
  }
  return out;
}

/** One-line summary of a trail for a list row (the tip carries the rest). */
export function trailSummary(trail: FigureTrail): string {
  switch (trail.kind) {
    case "sourced":
    case "sourced-stale":
      return `${trail.source.kind}:${trail.source.ref}`;
    case "pulled":
      return `machine: ${trail.provider ?? "?"} as of ${trail.as_of ?? "?"}`;
    default:
      return "";
  }
}

function SourceLine({ e }: { e: HistoryEntry }) {
  return (
    <>
      <code>{e.value}</code> · {e.source.kind}:{e.source.ref} — {e.rationale}{" "}
      <span className="muted-text">
        ({e.recorded_on}
        {e.session ? `, ${e.session}` : ""})
      </span>
    </>
  );
}

function SourcedBody({
  entry,
  stale,
  linked,
}: {
  entry: SourceEntry;
  stale?: string;
  linked: { id: string; topic?: string }[];
}) {
  const history = [...(entry.history ?? [])].reverse();
  return (
    <div className="trail">
      {stale !== undefined && (
        <div className="trail-row trail-stale">
          stale trail — the scenario now holds <code>{stale}</code>; the ledger describes:
        </div>
      )}
      <div className="trail-row">
        <span className="trail-k">value</span>
        <code>{entry.value}</code>
      </div>
      <div className="trail-row">
        <span className="trail-k">source</span>
        <span>
          {entry.source.kind}:{entry.source.ref}
        </span>
      </div>
      <div className="trail-row">
        <span className="trail-k">why</span>
        <span>{entry.rationale}</span>
      </div>
      <div className="trail-row">
        <span className="trail-k">recorded</span>
        <span>
          {entry.recorded_on}
          {entry.session ? ` · ${entry.session}` : ""}
        </span>
      </div>
      {history.length > 0 && (
        <>
          <div className="trail-sub">previously</div>
          <ul className="trail-list">
            {history.map((h, i) => (
              <li key={i}>
                <SourceLine e={h} />
              </li>
            ))}
          </ul>
        </>
      )}
      {linked.length > 0 && (
        <>
          <div className="trail-sub">decisions</div>
          <ul className="trail-list">
            {linked.map((d) => (
              <li key={d.id}>
                {d.topic ?? d.id}
                {d.topic ? <span className="muted-text"> ({d.id})</span> : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function PulledBody({
  trail,
  linked,
}: {
  trail: Extract<FigureTrail, { kind: "pulled" }>;
  linked: { id: string; topic?: string }[];
}) {
  return (
    <div className="trail">
      <div className="trail-row">
        machine: {trail.provider ?? "?"} as of {trail.as_of ?? "?"}
        {trail.line ? (
          <>
            {" "}
            <span className="muted-text">
              (line <code>{trail.line}</code>)
            </span>
          </>
        ) : null}
        {trail.projected_from ? (
          <>
            {" "}
            <span className="muted-text">
              (projected from a check of the year before, {trail.projected_from})
            </span>
          </>
        ) : null}
      </div>
      {trail.superseded && (
        <>
          <div className="trail-sub">superseded hand entry</div>
          <ul className="trail-list">
            <li>
              <SourceLine e={trail.superseded} />
            </li>
          </ul>
        </>
      )}
      {linked.length > 0 && (
        <>
          <div className="trail-sub">decisions</div>
          <ul className="trail-list">
            {linked.map((d) => (
              <li key={d.id}>
                {d.topic ?? d.id}
                {d.topic ? <span className="muted-text"> ({d.id})</span> : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** One figure's trail, the tip's body — a pulled stamp or a ledger entry. */
function TrailBody({ path, trail, ctx }: { path: string; trail: FigureTrail; ctx: TrailCtx }) {
  if (trail.kind === "none") return null;
  const linked = linkedDecisions(path, trail, ctx.decisions);
  return trail.kind === "pulled" ? (
    <PulledBody trail={trail} linked={linked} />
  ) : (
    <SourcedBody
      entry={trail}
      stale={trail.kind === "sourced-stale" ? trail.live_value : undefined}
      linked={linked}
    />
  );
}

/** The paths of `paths` that carry a trail in `provenance`, in order. */
export function trailedPaths(paths: string[], provenance?: Record<string, FigureTrail>): string[] {
  return paths.filter((p) => {
    const t = provenance?.[p];
    return t !== undefined && t.kind !== "none";
  });
}

/** One visible line naming where a row's figures came from: the trail's own
 *  summary for one figure, a count by kind for several, "" for none. */
export function sourcesSummary(paths: string[], provenance?: Record<string, FigureTrail>): string {
  const trailed = trailedPaths(paths, provenance);
  if (trailed.length === 0) return "";
  if (trailed.length === 1) return trailSummary(provenance![trailed[0] as string] as FigureTrail);
  const n = { pulled: 0, sourced: 0, stale: 0 };
  for (const p of trailed) {
    const k = provenance![p]?.kind;
    if (k === "pulled") n.pulled += 1;
    else if (k === "sourced") n.sourced += 1;
    else if (k === "sourced-stale") n.stale += 1;
  }
  const parts = [
    n.pulled && `${n.pulled} pulled`,
    n.sourced && `${n.sourced} recorded`,
    n.stale && `${n.stale} stale`,
  ].filter(Boolean);
  return `${trailed.length} figures: ${parts.join(", ")}`;
}

/** One InfoTip for a row read from several figures (a return line): each
 *  trailed figure by path, then its trail. Nothing when none has a trail. */
export function FiguresTrailTip({
  label,
  paths,
  ctx,
}: {
  label: string;
  paths: string[];
  ctx: TrailCtx;
}) {
  if (trailedPaths(paths, ctx.provenance).length === 0) return null;
  return (
    <span className="figure-trail">
      <InfoTip label={label} wide>
        <TrailBlocks paths={paths} ctx={ctx} />
      </InfoTip>
    </span>
  );
}

/** Each trailed figure of `paths` by path, then its trail: the body of a
 *  tip for a row read from several figures, and of a rule's tip. */
export function TrailBlocks({ paths, ctx }: { paths: string[]; ctx: TrailCtx }) {
  return (
    <>
      {trailedPaths(paths, ctx.provenance).map((p) => (
        <span key={p} className="trail-figure" data-figure={p}>
          <code className="trail-path">{p}</code>
          <TrailBody path={p} trail={ctx.provenance![p] as FigureTrail} ctx={ctx} />
        </span>
      ))}
    </>
  );
}

/** The InfoTip for one figure path. Renders nothing when the path has no
 *  trail. `anchor` marks THE instance a jump lands on (the Overview's input
 *  list): it carries the DOM id, scrolls into view and opens when focused. */
export function FigureTrailTip({
  path,
  ctx,
  anchor = false,
}: {
  path: string;
  ctx: TrailCtx;
  anchor?: boolean;
}) {
  const trail = ctx.provenance?.[path];
  const focused = anchor && ctx.focus === path;
  const ref = useRef<HTMLSpanElement>(null);
  // The anchor's owner (the Overview's input list) opens its own
  // disclosure on a jump; this tip only brings itself into view.
  useEffect(() => {
    if (focused) ref.current?.scrollIntoView({ block: "center" });
  }, [focused]);
  if (!trail || trail.kind === "none") return null;
  const label = `Where ${path} came from`;
  return (
    <span ref={ref} className="figure-trail" data-figure={path}>
      <InfoTip label={label} wide autoOpen={focused}>
        <TrailBody path={path} trail={trail} ctx={ctx} />
      </InfoTip>
    </span>
  );
}
