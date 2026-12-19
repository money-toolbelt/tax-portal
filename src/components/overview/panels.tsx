// The estimate's panels, as the predecessor's Overview showed them: income by
// source, safe harbor, the state part-year layer, the bunching note, where
// the inputs came from and the engine's warnings. Ported from the
// predecessor's frontend (src/components/OverviewDashboard.tsx) and laid out
// for a phone: label and value rows, never a table wider than the screen.
// Every figure is one the engine computed; every tax sentence is the engine's
// prose or structural labelling. The screens in src/screens place them.
//
// Not ported here, because each needs another engine call or data the portal
// does not read yet: income history, next actions, debt paydown, the
// filing-status split ladders, documents and collection.

import { useState, type ReactNode } from "react";
import type { Estimate, FigureTrail, Money } from "../../types";
import { FigureTrailTip, figureAnchorId, trailSummary, type TrailCtx } from "./FigureTrailTip";
import { InfoTip, num, Section, usd, USD, type Tone } from "./ui";

/** Cents-exact USD, for per-check figures where a figure such as $1,234.56 must not round. */
const USD_EXACT = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function usdExact(m?: Money | null): string {
  const n = num(m);
  return n === null ? "—" : USD_EXACT.format(n);
}

export function harborTone(status?: string): Tone {
  if (status === "covered") return "ok";
  if (status === "short" || status === "past_installment_short") return "warn";
  return "muted";
}

export function harborLabel(status?: string): string {
  switch (status) {
    case "covered":
      return "Covered";
    case "short":
      return "Short";
    case "past_installment_short":
      return "Installment short";
    default:
      return status ?? "Unknown";
  }
}

/** One label and value row. */
export function Row({
  label,
  value,
  hint,
  extra,
  total = false,
  swatch,
  valueHint,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  /** Beside the label: trail tips. */
  extra?: ReactNode;
  total?: boolean;
  /** A chart colour class (c1 to c6). */
  swatch?: string;
  valueHint?: ReactNode;
}) {
  return (
    <li className={`row${total ? " row-total" : ""}`}>
      {swatch && <span className={`row-swatch ${swatch}`} aria-hidden="true" />}
      <span className="row-label">
        {label}
        {extra}
        {hint && <small>{hint}</small>}
      </span>
      <span className="row-value">
        {value}
        {valueHint && <small>{valueHint}</small>}
      </span>
    </li>
  );
}

type MoneySource = "wages" | "interest" | "ordinary_dividends" | "schedule_e_net";
/** `paths` are the scenario figure paths behind each source — where the
 *  trail tips hang. Schedule E is a worksheet net (many lines), so its lines
 *  surface in the "Input figures" list instead. */
const SOURCES: { key: MoneySource; label: string; paths: string[] }[] = [
  { key: "wages", label: "Wages", paths: ["wages"] },
  { key: "interest", label: "Interest", paths: ["interest"] },
  { key: "ordinary_dividends", label: "Dividends", paths: ["ordinary_dividends", "qualified_dividends"] },
  { key: "schedule_e_net", label: "Rental (Schedule E)", paths: [] },
];

/** The positive income sources, each with its chart colour. */
export function incomeRows(income: NonNullable<Estimate["income"]>) {
  return [
    ...SOURCES.map((s) => ({ label: s.label, value: num(income[s.key]) ?? 0, paths: s.paths })),
    {
      label: "Capital gains",
      value: num(income.capital?.net_total) ?? 0,
      paths: ["short_term_gains", "long_term_gains", "capital_gain_distributions"],
    },
  ]
    .filter((r) => r.value > 0)
    .map((r, i) => ({ ...r, swatch: `c${i + 1}` }));
}

/** Projected income by source — a single segmented bar plus per-source rows.
 *  Capital is pulled from the nested net_total. Only positive sources are shown
 *  (a loss lowers AGI but isn't an income source to stack). */
export function IncomeBySource({ est, trails }: { est: Estimate; trails: TrailCtx }) {
  const income = est.income;
  if (!income) return null;
  const rows = incomeRows(income);
  const total = rows.reduce((a, r) => a + r.value, 0);
  // Reported on 1040 line 2a and taxed nowhere, so outside the total.
  const taxExempt = num(income.tax_exempt_interest) ?? 0;
  // Its private activity part is an AMT preference (Form 6251 line 2g);
  // the part of unknown share is named by the engine, never guessed.
  const privateActivity = num(est.amt?.private_activity_bond_interest) ?? 0;
  const unknownShare = est.amt?.private_activity_unknown;
  // Its caveat is the ENGINE's warning, quoted verbatim.
  const unknownNote = est.warnings?.find((w) => w.code === "amt_private_activity_unknown")?.message;
  // Foreign tax paid at source is a credit, not income (Schedule 3 line 1).
  const foreignTax = est.credits?.foreign_tax;
  const foreignPaid = num(foreignTax?.paid) ?? 0;
  if (total <= 0) return null;
  const pct = (v: number) => `${Math.round((v / total) * 100)}%`;

  return (
    <Section title="Income by source" subtitle="Projected for the full year">
      <div className="share-bar" role="img" aria-label={rows.map((r) => `${r.label} ${pct(r.value)}`).join(", ")}>
        {rows.map((r) => (
          <span key={r.label} className={r.swatch} style={{ width: `${(r.value / total) * 100}%` }} />
        ))}
      </div>
      <ul className="rows" aria-label="Projected income by source">
        {rows.map((r) => (
          <Row
            key={r.label}
            swatch={r.swatch}
            label={r.label}
            extra={r.paths.map((p) => (
              <FigureTrailTip key={p} path={p} ctx={trails} />
            ))}
            value={USD.format(r.value)}
            valueHint={pct(r.value)}
          />
        ))}
        <Row total label="Total income" value={USD.format(total)} />
        {taxExempt > 0 && (
          <Row
            label="Tax-exempt interest"
            hint="Not taxed, not in the total"
            extra={<FigureTrailTip path="tax_exempt_interest" ctx={trails} />}
            value={USD.format(taxExempt)}
          />
        )}
        {privateActivity > 0 && (
          <Row
            label="Of it, private activity bond interest"
            hint="An AMT preference"
            extra={<FigureTrailTip path="private_activity_bond_interest" ctx={trails} />}
            value={USD.format(privateActivity)}
          />
        )}
        {unknownShare && (
          <Row
            label={`Of it, private-activity share unknown: ${(unknownShare.named ?? []).join(", ")}`}
            extra={unknownNote && <InfoTip label="Unknown private-activity share">{unknownNote}</InfoTip>}
            value={usd(unknownShare.unknown_amount)}
          />
        )}
        {foreignPaid > 0 && (
          <Row
            label="Foreign tax paid at source"
            hint={foreignTax?.path === "direct" ? `A credit, not income: −${usd(foreignTax.credit)}` : "A credit, not income: Form 1116"}
            extra={
              <>
                <FigureTrailTip path="foreign_tax_paid" ctx={trails} />
                {foreignTax?.note && <InfoTip label="Foreign tax credit">{foreignTax.note}</InfoTip>}
              </>
            }
            value={USD.format(foreignPaid)}
          />
        )}
      </ul>
    </Section>
  );
}

export function SafeHarborCard({ est, trails }: { est: Estimate; trails: TrailCtx }) {
  const sh = est.safe_harbor;
  const ex = sh?.explain;
  if (!ex) return null;
  const w = ex.projected_withholding;
  const plan = est.payments?.withholding_plan;
  const short = (num(sh?.shortfall) ?? 0) > 0;
  const checks = plan?.remaining_checks;
  // Each row names the scenario figure paths it is projected from, so its
  // trail tips sit beside the label (nothing renders for an untrailed path).
  const rows = [
    { label: "Withheld to date", value: w?.ytd, paths: ["federal_withholding_ytd"] },
    {
      label: checks
        ? `Remaining regular withholding (${checks} checks × ${usdExact(plan?.per_check_regular)})`
        : "Remaining regular withholding",
      value: w?.remaining_regular,
      paths: ["withholding_plan.remaining_checks", "withholding_plan.per_check_regular"],
    },
    {
      label: checks
        ? `Remaining extra withholding (${checks} checks × ${usdExact(plan?.per_check_extra)})`
        : "Remaining extra withholding",
      value: w?.remaining_extra,
      paths: ["withholding_plan.per_check_extra"],
    },
    { label: "Planned additional withholding (lump)", value: w?.planned_lump, paths: ["planned_additional_withholding"] },
    {
      label: "Additional Medicare Tax withheld",
      value: w?.additional_medicare,
      paths: ["additional_medicare_withheld", "unlinked_additional_medicare_withheld"],
    },
    { label: "Backup withholding (1099 box 4)", value: w?.backup, paths: ["backup_withholding"] },
    { label: "Withheld from retirement distributions (1099-R box 4)", value: w?.retirement, paths: ["retirement_withholding"] },
  ].filter((r) => (num(r.value) ?? 0) > 0);
  return (
    <Section
      title="Safe harbor"
      subtitle="The § 6654 underpayment-penalty floor, explained by the engine"
      right={
        <>
          {ex.rule?.text && <InfoTip label="The safe-harbor rule">{ex.rule.text}</InfoTip>}
          {ex.withholding_timing_note && (
            <InfoTip label="Why withholding timing doesn't matter">{ex.withholding_timing_note}</InfoTip>
          )}
          <span className={`pill pill-${harborTone(sh?.status)}`}>{harborLabel(sh?.status)}</span>
        </>
      }
    >
      <ul className="rows">
        <Row label="Floor" hint={sh?.binding?.label ?? "Binding safe-harbor target"} value={usd(ex.floor)} />
        <Row
          label="Withholding by Dec 31"
          hint={
            plan
              ? `${checks ?? "—"} checks × (${usdExact(plan.per_check_regular)} regular + ${usdExact(plan.per_check_extra)} extra) to come`
              : "Withheld to date and planned, counted evenly"
          }
          value={usd(w?.total)}
        />
        <Row
          label="Shortfall"
          hint={short ? "After withholding and estimated payments" : "The floor is covered"}
          value={<span className={short ? "attention" : "positive"}>{usd(sh?.shortfall)}</span>}
        />
      </ul>
      {rows.length > 0 && (
        <details className="fold">
          <summary>How the year-end withholding adds up to {usdExact(w?.total)}</summary>
          <ul className="rows fold-body" aria-label="Projected year-end withholding, by part">
            {rows.map((r) => (
              <Row
                key={r.label}
                label={r.label}
                extra={r.paths.map((p) => (
                  <FigureTrailTip key={p} path={p} ctx={trails} />
                ))}
                value={usdExact(r.value)}
              />
            ))}
            <Row total label="Projected year-end withholding" value={usdExact(w?.total)} />
          </ul>
        </details>
      )}
      {short && ex.per_check_equivalent && checks ? (
        <p className="callout callout-attention">
          Closing it through payroll instead: about {usdExact(ex.per_check_equivalent)} more withholding on each of the{" "}
          {checks} remaining checks.
        </p>
      ) : null}
      {short && (
        <p className="callout callout-attention">
          Withholding alone leaves {usdExact(ex.shortfall_after_withholding)} of the floor uncovered.
        </p>
      )}
    </Section>
  );
}

/** The MA card's capital-loss rows: each loss the engine applied (MA
 *  Schedules B and D, M.G.L. c. 62 § 2(c)(2), (4)) and the carryforward to
 *  next year, as [label, amount]. Empty when the year applied and carried
 *  nothing. */
export function maCapitalLossRows(ma?: Estimate["ma"]): [string, string][] {
  const c = ma?.capital_losses;
  if (!c) return [];
  const rows: [string, string][] = [];
  const applied: [Money | undefined, string][] = [
    [c.short_term_against_interest_dividends, "Short-term loss against interest and dividends"],
    [c.short_term_against_long_term, "Short-term loss against long-term gains"],
    [c.long_term_against_short_term, "Long-term loss against short-term gains"],
    [c.long_term_against_interest_dividends, "Long-term loss against interest and dividends"],
  ];
  for (const [m, label] of applied) {
    if ((num(m) ?? 0) > 0) rows.push([label, usd(m)]);
  }
  const short = num(c.short_term_carryforward_to_next_year) ?? 0;
  const long = num(c.long_term_carryforward_to_next_year) ?? 0;
  if (short > 0 || long > 0) {
    rows.push([
      "Capital loss carried to next year (short-term, long-term)",
      `${usd(c.short_term_carryforward_to_next_year)}, ${usd(c.long_term_carryforward_to_next_year)}`,
    ]);
  }
  return rows;
}

// The Massachusetts part-year layer (Form 1-NR/PY): the state side of a
// part-year residence, computed by the engine alongside the federal estimate.
// Renders nothing when the scenario has no `ma` block. Separate from the
// federal figures — MA has its own balance and no safe-harbor math.
export function MassachusettsCard({ ma }: { ma?: Estimate["ma"] }) {
  if (!ma) return null;
  const kind = ma.balance?.kind === "refund" ? "refund" : "balance due";
  const losses = maCapitalLossRows(ma);
  const classes = [
    "5% class",
    (num(ma.short_term_tax) ?? 0) > 0 ? "8.5% short-term" : null,
    (num(ma.surtax) ?? 0) > 0 ? "Fair Share surtax" : null,
  ]
    .filter(Boolean)
    .join(" + ");
  return (
    <Section
      title="Massachusetts (part-year)"
      subtitle={`${ma.resident_days ?? "—"} of ${ma.days_in_year ?? "—"} resident days, separate from the federal figures`}
    >
      <ul className="rows" aria-label="Massachusetts part-year estimate">
        <Row label="5% income − prorated exemptions" value={`${usd(ma.flat_income)} − ${usd(ma.exemptions)}`} />
        {losses.map(([label, amount]) => (
          <Row key={label} label={label} value={amount} />
        ))}
        <Row label={`MA tax (${classes})`} value={usd(ma.total_tax)} />
        {(num(ma.withholding_1099) ?? 0) > 0 ? (
          <>
            <Row label="MA withholding on W-2s (line 42a)" value={usd(ma.withholding)} />
            <Row label="MA withholding on 1099s (line 42b)" value={usd(ma.withholding_1099)} />
          </>
        ) : (
          <Row label="MA withholding" value={usd(ma.withholding)} />
        )}
        <Row total label={`MA ${kind}`} value={usd(ma.balance?.amount)} />
      </ul>
    </Section>
  );
}

// An optimizer tip: when the standard deduction wins but doubling a year's
// charitable giving would itemize, surface the multi-year saving. Renders
// nothing unless the engine flagged it worth suggesting.
export function BunchingNote({ deduction }: { deduction?: Estimate["deduction"] }) {
  const b = deduction?.bunching;
  if (!b?.suggested) return null;
  return (
    <Section title="Deduction opportunity" subtitle="A move worth considering this year">
      <p>
        You're taking the <strong>standard</strong> deduction, {usd(b.headroom)} short of itemizing. Concentrating{" "}
        <strong>two years of charitable giving into this year</strong> (then taking the standard next year) would
        itemize, saving about <strong>{usd(b.two_year_saving)}</strong> over the two years.
      </p>
    </Section>
  );
}

/** Freshness of the pulled inputs: which providers fed the estimate and the
 *  oldest pull date. Nothing renders for a hand-maintained scenario (no
 *  `pulled` provenance). */
export function SyncedNote({ pulled }: { pulled?: Estimate["pulled"] }) {
  const entries = Object.entries(pulled ?? {});
  if (entries.length === 0) return null;
  const dates = entries.map(([, v]) => v.as_of).filter((d): d is string => !!d);
  const providers = [...new Set(entries.map(([, v]) => v.provider).filter(Boolean))];
  const oldest = dates.length ? [...dates].sort()[0] : undefined;
  return (
    <details className="fold">
      <summary>
        {entries.length} input{entries.length === 1 ? "" : "s"} synced
        {providers.length ? ` from ${providers.join(", ")}` : ""}
        {oldest ? `, oldest as of ${oldest}` : ""}
      </summary>
      <ul className="rows fold-body">
        {entries.map(([field, v]) => (
          <Row key={field} label={<code>{field}</code>} hint={v.provider ?? "?"} value={v.as_of ?? "?"} />
        ))}
      </ul>
    </details>
  );
}

/** Every trailed input figure, by path — the ledger's own list beside the
 *  panels, so a figure no panel shows (a rental worksheet line, a savings
 *  balance, an estimated payment) still has its trail one tap away. This list
 *  holds THE anchor per path a "jump to figure" lands on. Renders nothing
 *  when no figure carries a trail. */
export function InputFigures({ trails }: { trails: TrailCtx }) {
  // The disclosure's open state is owned here and DERIVED in render: a jump
  // (trails.focus) opens it in the same commit the anchored row mounts, so
  // the tip's scrollIntoView lands; once the user toggles it, theirs wins.
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const open = userOpen ?? trails.focus != null;
  const entries = Object.entries(trails.provenance ?? {})
    .filter((e): e is [string, Exclude<FigureTrail, { kind: "none" }>] => e[1].kind !== "none")
    .sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return null;
  const hand = entries.filter(([, t]) => t.kind !== "pulled").length;
  const machine = entries.length - hand;
  return (
    <details
      className="fold"
      open={open}
      onToggle={(e) => {
        const now = (e.currentTarget as HTMLDetailsElement).open;
        if (now !== open) setUserOpen(now);
      }}
    >
      <summary>
        {entries.length} trailed input figure{entries.length === 1 ? "" : "s"}: {hand} hand-entered, {machine}{" "}
        machine-pulled
      </summary>
      <ul className="rows fold-body figure-list">
        {entries.map(([path, t]) => (
          <li key={path} id={figureAnchorId(path)} className={`row${trails.focus === path ? " figure-focus" : ""}`}>
            <span className="row-label">
              <code>{path}</code>
              <FigureTrailTip path={path} ctx={trails} anchor />
              <small>
                {trailSummary(t)}
                {t.kind === "sourced-stale" ? " (stale)" : ""}
              </small>
            </span>
            {t.kind === "sourced" || t.kind === "sourced-stale" ? <span className="row-value">{t.value}</span> : null}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** The engine's warnings, verbatim, folded under one line. */
export function Warnings({ warnings }: { warnings?: Estimate["warnings"] }) {
  const list = (warnings ?? []).filter((w) => w.message);
  if (list.length === 0) return null;
  return (
    <section className="card" aria-label="Notes from the engine">
      <details className="fold">
        <summary>
          {list.length === 1 ? "1 note" : `${list.length} notes`} from the engine on what this estimate leaves out
        </summary>
        <ul className="note-list fold-body">
          {list.map((w, i) => (
            <li key={`${w.code ?? ""}-${i}`}>{w.message}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}
