// The estimate, as the predecessor's Overview showed it: the obligation
// tiles, income by source, safe harbor, the state part-year layer, the bracket
// ladder, the next-dollar rates, banked losses and the bunching note. Ported
// from the predecessor's frontend (src/components/OverviewDashboard.tsx);
// every figure is one the engine computed, and every tax sentence is the
// engine's prose or structural labelling.
//
// Not ported here, because each needs another engine call or data the portal
// does not read yet: income history, next actions, debt paydown, the
// filing-status split ladders, the data trail, documents and collection.

import { useState } from "react";
import type { Estimate, FigureTrail, Money } from "../../types";
import { FigureTrailTip, figureAnchorId, trailSummary, type TrailCtx } from "./FigureTrailTip";
import { BankedLosses, NextDollarCard, TaxBracketsCard } from "./TaxPanels";
import { InfoTip, num, Section, StatTile, usd, USD, type Tone } from "./ui";

/** Cents-exact USD, for per-check figures where $1,357.25 must not round. */
const USD_EXACT = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function usdExact(m?: Money | null): string {
  const n = num(m);
  return n === null ? "—" : USD_EXACT.format(n);
}

function harborTone(status?: string): Tone {
  if (status === "covered") return "ok";
  if (status === "short" || status === "past_installment_short") return "warn";
  return "muted";
}

function harborLabel(status?: string): string {
  switch (status) {
    case "covered":
      return "covered";
    case "short":
      return "short";
    case "past_installment_short":
      return "installment short";
    default:
      return status ?? "unknown";
  }
}

type MoneySource = "wages" | "interest" | "ordinary_dividends" | "schedule_e_net";
/** `paths` are the scenario figure paths behind each source — where the
 *  trail tips hang. Schedule E is a worksheet net (many lines), so its lines
 *  surface in the "Input figures" list instead. */
const SOURCES: { key: MoneySource; label: string; cls: string; paths: string[] }[] = [
  { key: "wages", label: "Wages", cls: "is-wages", paths: ["wages"] },
  { key: "interest", label: "Interest", cls: "is-interest", paths: ["interest"] },
  {
    key: "ordinary_dividends",
    label: "Dividends",
    cls: "is-dividends",
    paths: ["ordinary_dividends", "qualified_dividends"],
  },
  { key: "schedule_e_net", label: "Schedule E", cls: "is-schedule-e", paths: [] },
];

/** Projected income by source — a single segmented bar plus per-source totals.
 *  Capital is pulled from the nested net_total. Only positive sources are shown
 *  (a loss lowers AGI but isn't an income source to stack). Per payer and by
 *  month: the income history card below. */
function IncomeBySource({
  income,
  amt,
  foreignTax,
  warnings,
  trails,
}: {
  income: NonNullable<Estimate["income"]>;
  amt?: Estimate["amt"];
  foreignTax?: NonNullable<Estimate["credits"]>["foreign_tax"];
  warnings?: Estimate["warnings"];
  trails: TrailCtx;
}) {
  const rows = [
    ...SOURCES.map((s) => ({
      label: s.label,
      cls: s.cls,
      value: num(income[s.key]) ?? 0,
      paths: s.paths,
    })),
    {
      label: "Capital gains",
      cls: "is-capital",
      value: num(income.capital?.net_total) ?? 0,
      paths: ["short_term_gains", "long_term_gains", "capital_gain_distributions"],
    },
  ].filter((r) => r.value > 0);

  const total = rows.reduce((a, r) => a + r.value, 0);
  // Reported on 1040 line 2a and taxed nowhere, so outside the total.
  const taxExempt = num(income.tax_exempt_interest) ?? 0;
  // Its private activity part is an AMT preference (Form 6251 line 2g);
  // the part of unknown share is named by the engine, never guessed.
  const privateActivity = num(amt?.private_activity_bond_interest) ?? 0;
  const unknownShare = amt?.private_activity_unknown;
  // Its caveat is the ENGINE's warning, quoted verbatim.
  const unknownNote = warnings?.find((w) => w.code === "amt_private_activity_unknown")?.message;
  // Foreign tax paid at source is a credit, not income (Schedule 3 line 1).
  const foreignPaid = num(foreignTax?.paid) ?? 0;
  if (total <= 0) return null;

  return (
    <div className="income-src">
      <div className="income-bar" role="img" aria-label="Projected income by source">
        {rows.map((r) => (
          <span
            key={r.label}
            className={`income-seg ${r.cls}`}
            style={{ width: `${(r.value / total) * 100}%` }}
            title={`${r.label}: ${USD.format(r.value)}`}
          />
        ))}
      </div>
      <table className="table" aria-label="Projected income by source">
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <td>
                <span className={`swatch ${r.cls}`} aria-hidden /> {r.label}
                {r.paths.map((p) => (
                  <FigureTrailTip key={p} path={p} ctx={trails} />
                ))}
              </td>
              <td className="num">{USD.format(r.value)}</td>
              <td className="num muted-cell">{Math.round((r.value / total) * 100)}%</td>
            </tr>
          ))}
          <tr className="row-total">
            <td>Total income</td>
            <td className="num">{USD.format(total)}</td>
            <td />
          </tr>
          {taxExempt > 0 && (
            <tr>
              <td>
                Tax-exempt interest (not taxed, not in the total)
                <FigureTrailTip path="tax_exempt_interest" ctx={trails} />
              </td>
              <td className="num muted-cell">{USD.format(taxExempt)}</td>
              <td />
            </tr>
          )}
          {privateActivity > 0 && (
            <tr>
              <td>
                of it, private activity bond interest (an AMT preference)
                <FigureTrailTip path="private_activity_bond_interest" ctx={trails} />
              </td>
              <td className="num muted-cell">{USD.format(privateActivity)}</td>
              <td />
            </tr>
          )}
          {unknownShare && (
            <tr>
              <td>
                of it, private-activity share unknown: {(unknownShare.named ?? []).join(", ")}
                {unknownNote && (
                  <InfoTip label="Unknown private-activity share">{unknownNote}</InfoTip>
                )}
              </td>
              <td className="num muted-cell">{usd(unknownShare.unknown_amount)}</td>
              <td />
            </tr>
          )}
          {foreignPaid > 0 && (
            <tr>
              <td>
                Foreign tax paid at source (a credit, not income)
                <FigureTrailTip path="foreign_tax_paid" ctx={trails} />
                {foreignTax?.note && (
                  <InfoTip label="Foreign tax credit">{foreignTax.note}</InfoTip>
                )}
              </td>
              <td className="num muted-cell">{USD.format(foreignPaid)}</td>
              <td className="num muted-cell">
                {foreignTax?.path === "direct"
                  ? `−${usd(foreignTax.credit)}`
                  : "Form 1116"}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function SafeHarborCard({ est, trails }: { est?: Estimate | null; trails: TrailCtx }) {
  const sh = est?.safe_harbor;
  const ex = sh?.explain;
  if (!ex) return null;
  const w = ex.projected_withholding;
  const plan = est?.payments?.withholding_plan;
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
    {
      label: "Planned additional withholding (lump)",
      value: w?.planned_lump,
      paths: ["planned_additional_withholding"],
    },
    {
      label: "Additional Medicare Tax withheld",
      value: w?.additional_medicare,
      paths: ["additional_medicare_withheld", "unlinked_additional_medicare_withheld"],
    },
    {
      label: "Backup withholding (1099 box 4)",
      value: w?.backup,
      paths: ["backup_withholding"],
    },
    {
      label: "Withheld from retirement distributions (1099-R box 4)",
      value: w?.retirement,
      paths: ["retirement_withholding"],
    },
  ].filter((r) => (num(r.value) ?? 0) > 0);
  return (
    <Section
      title="Safe harbor"
      subtitle="the § 6654 underpayment-penalty floor, explained by the engine"
      right={
        <>
          {ex.rule?.text && (
            <InfoTip label="The safe-harbor rule">{ex.rule.text}</InfoTip>
          )}
          {ex.withholding_timing_note && (
            <InfoTip label="Why withholding timing doesn't matter">
              {ex.withholding_timing_note}
            </InfoTip>
          )}
          <span className={`pill pill-${harborTone(sh?.status)}`}>
            {harborLabel(sh?.status)}
          </span>
        </>
      }
    >
      <div className="tiles">
        <StatTile
          label="Floor"
          value={usd(ex.floor)}
          hint={sh?.binding?.label ?? "binding safe-harbor target"}
        />
        <StatTile
          label="Withholding by Dec 31"
          value={usd(w?.total)}
          hint={
            plan
              ? `${checks ?? "—"} checks × (${usdExact(plan.per_check_regular)} regular + ${usdExact(plan.per_check_extra)} extra) to come`
              : "YTD + planned, all counted evenly"
          }
        />
        <StatTile
          label="Shortfall"
          value={usd(sh?.shortfall)}
          tone={short ? "warn" : "ok"}
          hint={short ? "after withholding and estimated payments" : "the floor is covered"}
        />
      </div>
      {rows.length > 0 && (
        <details className="synced-note">
          <summary>How the year-end withholding adds up to {usdExact(w?.total)}</summary>
          <table className="table" aria-label="Projected year-end withholding, by part">
            <tbody>
              {rows.map((r) => (
                <tr key={r.label}>
                  <td>
                    {r.label}
                    {r.paths.map((p) => (
                      <FigureTrailTip key={p} path={p} ctx={trails} />
                    ))}
                  </td>
                  <td className="num">{usdExact(r.value)}</td>
                </tr>
              ))}
              <tr className="row-total">
                <td>Projected year-end withholding</td>
                <td className="num">{usdExact(w?.total)}</td>
              </tr>
            </tbody>
          </table>
        </details>
      )}
      {short && ex.per_check_equivalent && checks ? (
        <p className="section-sub">
          Closing it through payroll instead: about {usdExact(ex.per_check_equivalent)} more
          withholding on each of the {checks} remaining checks.
        </p>
      ) : null}
      {short && (
        <p className="section-sub">
          Withholding alone leaves {usdExact(ex.shortfall_after_withholding)} of the floor
          uncovered.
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
// part-year residence, computed by the engine alongside the federal estimate. Renders
// nothing when the scenario has no `ma` block. Deliberately separate from the
// federal obligation tiles — MA has its own balance and no safe-harbor math.
function MassachusettsCard({ ma }: { ma?: Estimate["ma"] }) {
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
      subtitle={`${ma.resident_days ?? "—"} of ${ma.days_in_year ?? "—"} resident days — separate from the federal figures above`}
    >
      <table className="table" aria-label="Massachusetts part-year estimate">
        <tbody>
          <tr>
            <td>5% income − prorated exemptions</td>
            <td className="num">
              {usd(ma.flat_income)} − {usd(ma.exemptions)}
            </td>
          </tr>
          {losses.map(([label, amount]) => (
            <tr key={label}>
              <td>{label}</td>
              <td className="num">{amount}</td>
            </tr>
          ))}
          <tr>
            <td>MA tax ({classes})</td>
            <td className="num">{usd(ma.total_tax)}</td>
          </tr>
          {(num(ma.withholding_1099) ?? 0) > 0 ? (
            <>
              <tr>
                <td>MA withholding on W-2s (line 42a)</td>
                <td className="num">{usd(ma.withholding)}</td>
              </tr>
              <tr>
                <td>MA withholding on 1099s (line 42b)</td>
                <td className="num">{usd(ma.withholding_1099)}</td>
              </tr>
            </>
          ) : (
            <tr>
              <td>MA withholding</td>
              <td className="num">{usd(ma.withholding)}</td>
            </tr>
          )}
          <tr className="row-total">
            <td>MA {kind}</td>
            <td className="num">{usd(ma.balance?.amount)}</td>
          </tr>
        </tbody>
      </table>
    </Section>
  );
}

// An actionable optimizer tip: when the standard deduction wins but doubling a
// year's charitable giving would itemize, surface the multi-year saving. Renders
// nothing unless the engine flagged it worth suggesting.
function BunchingNote({ deduction }: { deduction?: Estimate["deduction"] }) {
  const b = deduction?.bunching;
  if (!b?.suggested) return null;
  return (
    <Section title="Deduction opportunity" subtitle="a move worth considering this year">
      <p className="section-sub">
        You're taking the <strong>standard</strong> deduction — {usd(b.headroom)} short of
        itemizing. Concentrating <strong>two years of charitable giving into this year</strong>{" "}
        (then taking the standard next year) would itemize, saving about{" "}
        <strong>{usd(b.two_year_saving)}</strong> over the two years.
      </p>
    </Section>
  );
}

/** Freshness of the pulled inputs: which providers fed the estimate and the
 *  oldest pull date (the staleness bound). Nothing renders for a fully
 *  hand-maintained scenario (no `pulled` provenance). Answers "how stale is our
 *  data" at a glance; a keyboard-accessible disclosure expands the per-figure
 *  provider + date (a native `<details>`, so it's focusable and Esc-dismissible —
 *  unlike a `title` tooltip). */
function SyncedNote({ pulled }: { pulled?: Estimate["pulled"] }) {
  const entries = Object.entries(pulled ?? {});
  if (entries.length === 0) return null;
  const dates = entries.map(([, v]) => v.as_of).filter((d): d is string => !!d);
  const providers = [...new Set(entries.map(([, v]) => v.provider).filter(Boolean))];
  const oldest = dates.length ? [...dates].sort()[0] : undefined;
  return (
    <details className="synced-note">
      <summary>
        {entries.length} input{entries.length === 1 ? "" : "s"} synced
        {providers.length ? ` from ${providers.join(", ")}` : ""}
        {oldest ? ` · oldest as of ${oldest}` : ""}
      </summary>
      <ul className="synced-detail">
        {entries.map(([field, v]) => (
          <li key={field}>
            {field}: {v.provider ?? "?"}{" "}
            <span className="muted-cell">({v.as_of ?? "?"})</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Every trailed input figure, by path — the ledger's own list beside the
 *  panels, so a figure no panel shows (a rental worksheet line, a savings
 *  balance, an estimated payment) still has its trail one click away. This
 *  list holds THE anchor per path a "jump to figure" from the Decisions
 *  view lands on. Renders nothing when no figure carries a trail. */
function InputFigures({ trails }: { trails: TrailCtx }) {
  // The disclosure's open state is owned here and DERIVED in render: a jump
  // (trails.focus) opens it in the same commit the anchored row mounts, so
  // the tip's scrollIntoView lands; once the user toggles it, theirs wins.
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const open = userOpen ?? trails.focus !== null;
  const entries = Object.entries(trails.provenance ?? {})
    .filter((e): e is [string, Exclude<FigureTrail, { kind: "none" }>] => e[1].kind !== "none")
    .sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return null;
  const hand = entries.filter(([, t]) => t.kind !== "pulled").length;
  const machine = entries.length - hand;
  return (
    <details
      className="synced-note"
      open={open}
      onToggle={(e) => {
        const now = (e.currentTarget as HTMLDetailsElement).open;
        if (now !== open) setUserOpen(now);
      }}
    >
      <summary>
        {entries.length} trailed input figure{entries.length === 1 ? "" : "s"}
        {` · ${hand} hand-entered · ${machine} machine-pulled`}
      </summary>
      <ul className="synced-detail figure-list">
        {entries.map(([path, t]) => (
          <li
            key={path}
            id={figureAnchorId(path)}
            className={trails.focus === path ? "figure-focus" : undefined}
          >
            <code>{path}</code>
            {t.kind === "sourced" || t.kind === "sourced-stale" ? (
              <>
                {" = "}
                <code>{t.value}</code>
              </>
            ) : null}
            {` · ${trailSummary(t)}`}
            {t.kind === "sourced-stale" ? <span className="pill pill-warn">stale</span> : null}
            <FigureTrailTip path={path} ctx={trails} anchor />
          </li>
        ))}
      </ul>
    </details>
  );
}

/** The estimate's panels. `trails` carries the figure provenance. */
export function EstimateOverview({ est }: { est: Estimate }) {
  const trails: TrailCtx = { provenance: est.provenance, decisions: undefined, focus: null };
  const balanceKind = est.balance?.kind;
  return (
    <div className="dashboard">
      <Section title="Estimate" subtitle={`tax year ${est.tax_year}, as of ${est.as_of}`}>
        <div className="tiles">
          <StatTile label="Projected tax" value={usd(est.total_liability)} hint="forecast federal liability, full year" />
          <StatTile
            label={balanceKind === "refund" ? "Projected refund" : "Projected balance due"}
            value={usd(est.balance?.amount)}
            tone={balanceKind === "refund" ? "ok" : "muted"}
            hint="at the current withholding pace"
          />
          <StatTile
            label="Withheld YTD"
            value={usd(est.payments?.federal_withholding_ytd)}
            hint="federal income tax withheld so far"
            tip={<FigureTrailTip path="federal_withholding_ytd" ctx={trails} />}
          />
          <StatTile
            label="Safe harbor"
            value={
              est.safe_harbor?.status ? (
                <span className={`pill pill-${harborTone(est.safe_harbor.status)}`}>{harborLabel(est.safe_harbor.status)}</span>
              ) : (
                "—"
              )
            }
            hint={est.safe_harbor?.explain ? "explained in the Safe harbor card below" : "underpayment-penalty floor"}
          />
        </div>

        <SyncedNote pulled={est.pulled} />
        <InputFigures trails={trails} />

        {est.income && (
          <>
            <h3 className="trend-subhead">Income by source (projected)</h3>
            <IncomeBySource
              income={est.income}
              amt={est.amt}
              foreignTax={est.credits?.foreign_tax}
              warnings={est.warnings}
              trails={trails}
            />
          </>
        )}
      </Section>

      <SafeHarborCard est={est} trails={trails} />
      <MassachusettsCard ma={est.ma} />
      <TaxBracketsCard tax={est.tax} effective={est.effective_rate} />
      <NextDollarCard nd={est.next_dollar} />
      <BankedLosses income={est.income} warnings={est.warnings} trails={trails} />
      <BunchingNote deduction={est.deduction} />
      <Warnings warnings={est.warnings} />
    </div>
  );
}

/** The engine's warnings, verbatim. */
function Warnings({ warnings }: { warnings?: Estimate["warnings"] }) {
  const list = (warnings ?? []).filter((w) => w.message);
  if (list.length === 0) return null;
  return (
    <Section title="Warnings" subtitle="from the engine, as it wrote them">
      <ul className="note-list">
        {list.map((w, i) => (
          <li key={`${w.code ?? ""}-${i}`}>{w.message}</li>
        ))}
      </ul>
    </Section>
  );
}
