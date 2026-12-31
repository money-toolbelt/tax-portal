// DTO shapes of the engine's JSON output, the same DTOs the predecessor's
// `tax … --json` printed. Copied from the predecessor's frontend (src/types.ts)
// so its views port with their types intact; some describe DTOs the engine
// does not produce yet. Only the fields the views read are typed, and every
// field is read defensively: the engine is the source of truth and may add
// fields.
//
// The predecessor's own header follows.
// DTO shapes consumed from the `tax` CLI's `--json` output. These mirror the
// serde structs in src-tauri (snake_case). We type only the fields the
// dashboard reads; everything is treated defensively since the CLI is the
// source of truth and may add fields.

/** The uniform envelope every `tax … --json` shell-out returns (see gui/mod.rs). */
export interface TaxResult {
  ok: boolean;
  exit_code: number;
  /** Parsed stdout JSON: the DTO on success, the error DTO on failure, or null. */
  data: unknown;
  stderr: string;
  command: string;
}

/** The build's version stamp (`core/version.rs`). */
export interface Version {
  /** Display version from the nearest `v*` tag: `0.2.0`, `0.2.0+3.g1c19d6d`. */
  semver: string;
  /** Plain `X.Y.Z` — the app bundle's version. */
  core: string;
  /** Raw `git describe` at build time, or `unknown`. */
  git: string;
  /** `tax <semver> (<git>)`, for the chip's tooltip. */
  full: string;
}

/** `tax config show` → resolved data plumbing. */
export interface Config {
  data_root?: string | null;
  /** Retired: the rclone spec of an old config. Never read through; without
   *  `drive` every data command refuses the config. */
  remote?: string | null;
  /** The Drive API store (`gdrive:<profile>/<folder id>`). */
  drive?: string | null;
  tax_year?: number | null;
}

/** A row of `tax fetch` (schema tax-fetch-plan/v1). */
export interface PlanRow {
  entity: string;
  id: string;
  cli: string;
  installed: boolean;
  status: string; // ready | needs-login | not-installed | no-fetch-capability | provider-down | … | skipped
  version: string | null;
  fetch: string;
  auth: string;
  command: string;
  note: string;
  entity_status: string; // active | winding-down | closed
  /** False when the entity-status gate or --provider skipped the row. */
  probed: boolean;
  /** Why an inactive entity was probed anyway, or why the row was skipped. */
  status_note: string | null;
}

export interface FetchPlan {
  schema: string;
  year: number;
  summary: {
    providers: number;
    ready: number;
    needs_login: number;
    unmapped_entities: number;
    probed: number;
    inactive_skipped: number;
    filtered: number;
    closed_hidden: number;
  };
  form_season: { open: boolean; opens: string };
  filter: {
    providers: string[];
    include_inactive: boolean;
    /** Effective: closed entities are listed (`--all`, or implied by
     *  `--include-inactive`). */
    all: boolean;
    unlinked: string[];
  };
  providers: PlanRow[];
  unmapped: {
    id: string;
    name: string;
    kind: string;
    entity_status: string;
    note: string;
  }[];
  /** What `--install` did, one entry per missing CLI (empty without it). */
  installs: InstallOutcome[];
  /** Non-fatal trouble the plan worked around (a failed year listing). */
  warnings: string[];
}

/** One `tax fetch --install` entry. */
export interface InstallOutcome {
  cli: string;
  /** installed | installed-not-on-path | failed | timed-out | no-source | no-cargo */
  status: string;
  /** The repository URL built from; "" when none is known. */
  source: string;
  /** The command that ran (rerun it by hand on failure); "" when none. */
  command: string;
  note: string;
}

/** A row of `tax checklist` (schema tax-checklist/v1). */
export interface ChecklistItem {
  entity: string;
  id: string;
  /** Whose return the form belongs to (the entity's owner); null when
   *  unattributed. */
  owner: "taxpayer" | "spouse" | "joint" | null;
  /** A joint entity's taxpayer percent; null = an even split. */
  taxpayer_share: string | null;
  form: string;
  status: string; // received | review | pending | skipped
  note: string;
  /** The issuer's furnishing date (ISO), or null for a form the cited
   *  table does not cover (params/due-dates.json). */
  due: string | null;
  /** Only for a pending form with a date: overdue | upcoming | later. */
  due_state: "overdue" | "upcoming" | "later" | null;
  /** Days from as_of to due; negative when overdue. */
  days_left: number | null;
  /** The latest date when the issuer extends its own return (K-1s). */
  extended_due: string | null;
  due_rule: string | null;
  due_source: string | null;
  due_note: string | null;
  /** The recorded reason the form will not arrive (`tax checklist skip`). */
  skip_reason: string | null;
  skipped_on: string | null;
}

export interface Checklist {
  schema: string;
  year: number;
  as_of: string;
  within_days: number;
  /** The per-return view (`--owner`), or null for both people on the return. */
  owner_filter: "taxpayer" | "spouse" | null;
  expected: number;
  received: number;
  skipped: number;
  overdue: number;
  upcoming: number;
  items: ChecklistItem[];
}

/** A landed document in `tax docs list` (schema tax-docs-list/v1). */
export interface DocsFile {
  /** path relative to the year folder. */
  path: string;
  /** comma-joined entity ids that claim this file, or "". */
  entity: string;
  /** comma-joined form ids matched from the filename, or "". */
  form: string;
  /** confirmed | review | unattributed */
  status: string;
}

/** `tax docs list` (schema tax-docs-list/v1). */
export interface DocsList {
  schema: string;
  year: number;
  /** the year folder documents are filed under. */
  root?: string;
  count: number;
  confirmed?: number;
  review?: number;
  unattributed?: number;
  files?: DocsFile[];
}

/** `run_sweep` stub payload (see gui/mod.rs::run_sweep). */
export interface SweepResult {
  stub: boolean;
  downloaded: number;
  note: string;
  plan: TaxResult;
}

/**
 * A Money value as the CLI emits it: a string-decimal amount (never a float,
 * so exact figures survive the wire). Parse to a number only for chart
 * geometry; display the string.
 */
export interface Money {
  amount: string;
}

/** One credit on a rental sale's closing statement: the amount, where it
 *  came from (the recorded settlement statement, the projection's
 *  computation, or neither), and its basis. */
export interface ClosingCredit {
  amount: Money;
  origin: "settlement_statement" | "computed" | "not_known";
  basis: string;
}

/** One installment of the § 6654 penalty walk (Form 2210 Part III). */
export interface PenaltyRow {
  due?: string;
  required?: Money;
  credited?: Money;
  underpayment?: Money;
  penalty?: Money;
}

/**
 * One dated point of `tax estimate --history` (schema `tax-estimate-trend/v1`).
 * Absent keys are omitted by the CLI (family §1.4), so every field is optional
 * and the UI reads defensively.
 */
export interface TrendPoint {
  as_of: string;
  agi?: Money;
  wages?: Money;
  total_liability?: Money;
  payments_total?: Money;
  withholding_total?: Money;
  balance?: { kind?: string; signed?: Money };
  safe_harbor?: {
    required?: Money;
    projected_payments?: Money;
    shortfall?: Money;
    /** covered | short | past_installment_short */
    status?: string;
  };
  /** Income by source, for the stacked bar. `capital`/`schedule_e` may be
   *  negative (a loss); the chart stacks positive sources only. */
  income?: {
    wages?: Money;
    interest?: Money;
    dividends?: Money;
    capital?: Money;
    schedule_e?: Money;
  };
  /** What fed this snapshot: each figure's trail as it stood the day it was
   *  taken (ledger entries and `pulled` stamps), untrailed figures left out.
   *  Absent on a snapshot taken before the estimate carried the map. */
  provenance?: Record<string, FigureTrail>;
}

export interface EstimateTrend {
  schema: string;
  tax_year: number;
  count: number;
  points: TrendPoint[];
}

/** What a change is measured in (`tax estimate --changes`). */
export interface ChangeMeasures {
  liability: Money;
  payments: Money;
  /** Positive = more due (or less refunded). */
  balance_due: Money;
  /** Present only when either side carries the Massachusetts layer. */
  ma_balance_due?: Money;
}

/** One end of a change: a recorded snapshot, a replayed scenario backup,
 *  or the scenario now (`--include-backups`). */
export interface ChangePoint {
  id: string;
  /** When it was recorded, RFC 3339 UTC. */
  at: string;
  kind: "snapshot" | "backup" | "legacy" | "current";
  path: string;
  /** What recorded it: `estimate`, `snapshot`, `pull`, `note figure`, … */
  trigger?: string | null;
  as_of?: string | null;
}

export interface Delta {
  before: Money;
  after: Money;
  delta: Money;
}

/** One group's step of the sequential substitution. */
export interface ChangeRow extends ChangeMeasures {
  group: string;
  paths: string[];
}

/** One change between consecutive points of `tax-estimate-changes/v1`. */
export interface EstimateChange {
  from: ChangePoint;
  to: ChangePoint;
  balance_due: Delta;
  total_liability: Delta;
  payments_total: Delta;
  ma_balance_due?: Delta | null;
  inputs: {
    path: string;
    group: string;
    before?: unknown;
    after?: unknown;
    trail?: FigureTrail | null;
  }[];
  /** Null when the inputs could not be computed again: `attribution_error`
   *  says why, as a note in `notes` does for a reader of the text. */
  attribution: {
    rows: ChangeRow[];
    /** The recorded change less the steps: nonzero only across an engine or
     *  parameters change. The rows plus this equal `total`. */
    interaction: ChangeMeasures;
    total: ChangeMeasures;
  } | null;
  /** Why `attribution` is null; absent when it is not. */
  attribution_error?: string;
  notes: string[];
}

/** A point left out of the chain, with why (`--changes`). */
export interface UnreplayablePoint extends ChangePoint {
  reason: string;
}

/** `tax estimate --changes --json` (schema `tax-estimate-changes/v1`). */
export interface EstimateChanges {
  schema: string;
  tax_year: number;
  count: number;
  /** Oldest first. */
  changes: EstimateChange[];
  /** The whole series, whatever `--since` keeps. */
  points: ChangePoint[];
  /** Consecutive pairs that are not a change, among those `--since` keeps. */
  unchanged: number;
  /** Points whose inputs could not be computed again, whatever `--since` keeps. */
  unreplayable: UnreplayablePoint[];
  notes: string[];
}

/** One rung of the ordinary bracket ladder (`tax.ordinary_bands[]`) — the
 *  rate is engine-formatted display percent (e.g. "22%"). */
export interface BracketBand {
  rate?: string;
  /** The same rate as a decimal string ("0.22"), for ordering. */
  rate_decimal?: string;
  from?: Money;
  /** Null on the unbounded top bracket. */
  up_to?: Money | null;
  income?: Money;
  tax?: Money;
}

/** Liability over its income bases; each null when its base is not positive. */
export interface EffectiveRate {
  on_agi?: string | null;
  on_taxable?: string | null;
}

/** One next-dollar rate row — label/note are engine prose. */
export interface NextDollarRate {
  character?: string;
  label?: string;
  note?: string | null;
  rate?: string;
  tax_on_probe?: Money;
}

/** The next-dollar analysis (`next_dollar`) — `method` is engine prose. */
export interface NextDollar {
  probe?: Money;
  method?: string;
  rates?: NextDollarRate[];
}

/** One `tax holdings` row (schema tax-holdings/v1). */
export interface HoldingRow {
  symbol?: string;
  providers?: string[];
  /** Null when no contributing provider valued the position. */
  market_value?: Money | null;
  /** False when any contributing feed carried no value (no yield shown). */
  value_complete?: boolean;
  /** 1099-DIV box 1a attributed to the symbol. */
  ytd_dividends?: Money;
  /** Every distribution attributed to the symbol (box 1a, 2a, 12 and 3):
   *  the yield's numerator. Equal to ytd_dividends unless a feed split a
   *  distribution out (fid's typed rows). */
  ytd_distributions?: Money;
  /** Engine-formatted percent ("0.25%"): ytd_distributions ÷ value (not
   *  ytd_dividends, which is box 1a alone); null where a yield wouldn't be
   *  honest. YTD realized, deliberately not annualized. */
  realized_yield?: string | null;
  /** Σ quantity × average price; null unless every contributing position
   *  carried one (never a partial sum). */
  cost_basis?: Money | null;
  /** Unrealized gain (+) / loss (−), same complete-or-null rule. */
  unrealized?: Money | null;
  /** The oldest stored-snapshot date among the contributing providers (fid
   *  serves its last imported export); null when every feed was live. */
  as_of?: string | null;
  /** After-tax layer (fund tax-character × the return's next-dollar
   *  rates) — every field null when the catalog has no entry for the
   *  symbol or the marginal rates are unavailable (never guessed). */
  keep_rate?: string | null;
  /** Engine-formatted cents kept per distribution dollar ("~64¢"). */
  keeps_per_dollar?: string | null;
  /** The federal-only keep-rate (keep_rate also takes a priced residence
   *  state's tax). */
  federal_keep_rate?: string | null;
  /** Share of the distribution dollar the residence state exempts; null
   *  without a residence state that has modeled rules. */
  state_exempt_share?: string | null;
  /** The residence state's tax on one distribution dollar; null unless
   *  the state's rate is known. */
  state_tax?: string | null;
  /** realized_yield × keep_rate, engine-formatted percent. */
  after_tax_yield?: string | null;
  /** Engine-owned ROC deferral caveat, when the fund's mix carries ROC. */
  roc_note?: string | null;
}

/** One engine-written comparable-fund sentence; figures all computed. The
 *  full fund names ride beside the tickers for the InfoTip legend. */
export interface HoldingComparison {
  held?: string;
  held_name?: string;
  comparable?: string;
  comparable_name?: string;
  sentence?: string;
}

/** What realizing a loss is worth this year: the liability drop and the
 *  added carryover to next year. */
export interface HarvestValue {
  saving?: Money;
  carried?: Money;
}

/** One position sitting below cost (`loss_harvest.candidates[]`). */
export interface HarvestCandidate {
  provider?: string;
  symbol?: string;
  quantity?: string | null;
  market_value?: Money | null;
  cost_basis?: Money | null;
  /** Positive magnitude. */
  loss?: Money;
  /** Null when the window is closed or the estimate is unavailable. */
  if_short_term?: HarvestValue | null;
  if_long_term?: HarvestValue | null;
  /** The losing lots priced at their own holding periods; null without
   *  lots, with a lot of unknown term, or unpriced. */
  by_lot?: HarvestValue | null;
  /** Engine sentence naming a purchase inside the wash-sale look-back. */
  wash_sale?: string | null;
  /** The provider's stored-snapshot date (fid); null for a live read. */
  as_of?: string | null;
  /** The position's losing lots (a feed that publishes tax lots: etrd);
   *  empty otherwise. The candidate's figures are their sums. */
  lots?: HarvestLot[];
}

/** One losing lot of a lot-level harvest candidate. */
export interface HarvestLot {
  acquired?: string | null;
  quantity?: string | null;
  cost_basis?: Money | null;
  market_value?: Money | null;
  /** Positive magnitude. */
  loss?: Money;
  /** "short", "long" or "unknown", as of the analysis date. */
  term?: string;
  /** For a short-term lot, the first day a sale is long-term. */
  long_term_from?: string | null;
}

/** The loss-harvest screen (`tax holdings` → `loss_harvest`). */
export interface LossHarvest {
  tax_year?: number;
  window_closes?: string;
  window_open?: boolean;
  days_left?: number | null;
  candidates?: HarvestCandidate[];
  /** § 1256 contracts below cost, left out of `candidates`: § 1256(a)(1)
   *  marks them to market at the year end, so the loss counts whether they
   *  are sold or held (60/40, no wash sale). Named in a note too. */
  section_1256?: {
    provider: string;
    symbol: string;
    kind: "broad-based index option" | "futures contract" | "futures option";
    /** Positive magnitude. */
    loss: Money;
  }[];
  total_loss?: Money;
  all_short_term?: HarvestValue | null;
  all_long_term?: HarvestValue | null;
  summary?: string | null;
  /** Engine sentence when a provider CLI warned its transaction feed may
   *  be incomplete: a candidate showing no wash sale may still have one. */
  wash_warning?: string | null;
  /** Position/account feeds the CLI warned may be incomplete, each
   *  `provider feed (codes)`. Screened, but a holding may be missing. */
  warned_feeds?: string[];
  /** Each provider whose purchases the wash-sale look-back could not check
   *  in full: unreadable captures and trade rows, and the codes of its
   *  CLI's transaction-feed warnings. */
  wash_unchecked?: WashUnchecked[];
  method?: string;
  notes?: string[];
}

/** One provider's gap in the wash-sale look-back (`wash_unchecked`). */
export interface WashUnchecked {
  provider: string;
  unreadable_captures: number;
  unreadable_rows: number;
  warnings: string[];
}

/** One priced holding's yearly federal tax drag in a taxable account. */
export interface LocationRow {
  symbol?: string;
  market_value?: Money;
  /** Engine-formatted percent of value per year. */
  drag_rate?: string;
  annual_drag?: Money;
}

/** The asset-location ranking; null without the after-tax layer. */
export interface AssetLocation {
  rows?: LocationRow[];
  total_drag?: Money;
  /** The year's remaining tax-advantaged contribution room. */
  shelter_room?: Money;
  summary?: string | null;
  method?: string;
  notes?: string[];
}

/** The fund catalog's reading of the year's dividends
 *  (`tax holdings` → `qualified_implied`). Sentences are engine prose. */
export interface QualifiedImplied {
  dividends?: Money;
  implied_qualified?: Money;
  summary?: string;
  /** What the all-ordinary fill overstates, at the next-dollar rates. */
  overstatement?: Money | null;
  overstatement_sentence?: string | null;
  providers?: {
    provider?: string;
    dividends?: Money;
    implied_qualified?: Money;
    cataloged?: Money;
    uncataloged?: { symbol?: string; dividends?: Money }[];
    unattributed?: Money;
  }[];
  notes?: string[];
}

export interface Holdings {
  schema: string;
  year?: number;
  rows?: HoldingRow[];
  /** Symbols that paid this year with no open position (closed trails). */
  income_only?: { symbol?: string; ytd_dividends?: Money; ytd_distributions?: Money }[];
  /** Comparable-fund sentences (empty without the after-tax layer). */
  comparisons?: HoldingComparison[];
  /** Engine-owned method prose for the after-tax layer (InfoTip text). */
  after_tax_method?: string | null;
  /** The residence state the keep-rates were figured for, and whether its
   *  rate entered them; null when no residence state is known. */
  after_tax_state?: { state: string; priced: boolean } | null;
  asset_location?: AssetLocation | null;
  loss_harvest?: LossHarvest;
  /** The catalog's reading of the year's all-ordinary dividends; null
   *  when none were captured. */
  qualified_implied?: QualifiedImplied | null;
  total_value?: Money;
  attributed_dividends?: Money;
  /** Every distribution attributed to a symbol (rows + income_only). */
  attributed_distributions?: Money;
  unattributed_dividends?: Money;
  /** The year's return of capital checked against the broker's basis;
   *  absent when the income captures hold none. */
  return_of_capital?: ReturnOfCapitalChecks;
  /** Engine caveats — rendered verbatim. */
  notes?: string[];
}

/** One symbol's return of capital at one provider, against the broker's
 *  basis in the positions captures around it. No lot is ever adjusted. */
export interface ReturnOfCapitalCheck {
  provider?: string;
  symbol?: string;
  return_of_capital?: Money;
  dates?: string[];
  /** The captures compared; null when none brackets the payments. */
  before?: string | null;
  after?: string | null;
  /** moved: the basis fell; not_moved: some lot kept its basis;
   *  unchecked: the captures cannot answer (see reason). */
  status?: "moved" | "not_moved" | "unchecked";
  moved_lots?: number;
  basis_drop?: Money;
  /** The lots (acquired null: the position compared whole) whose basis did
   *  not fall. */
  unmoved?: { acquired?: string | null; quantity?: string; basis?: Money }[];
  reason?: string;
}

export interface ReturnOfCapitalChecks {
  payments?: ReturnOfCapitalCheck[];
  /** Return of capital no symbol names, per provider. */
  no_symbol?: { provider?: string; return_of_capital?: Money }[];
  /** Each read the checks needed that missed; the notes and the warning
   *  carry the same reads as sentences. */
  unread?: ReturnOfCapitalUnread[];
}

/** A read the return-of-capital checks needed that missed. */
export interface ReturnOfCapitalUnread {
  code?:
    | "income_listing"
    | "income_capture"
    | "income_rows"
    | "positions_store"
    | "neighbour_income";
  /** The stored path, data-root relative (a directory ends in `/`). */
  path?: string;
  error?: string;
}

/** A slice the realized gains sold this year that was held when a return
 *  of capital was paid: its trade-price basis does not reflect it. */
export interface ReturnOfCapitalSale {
  provider?: string;
  symbol?: string;
  opened?: string;
  closed?: string;
  quantity?: string;
  dates?: string[];
  return_of_capital?: Money;
}

/** The headline totals of one § 1091 wash pass. */
export interface WashTotals {
  /** Loss disallowed across the year, the part netting out through
   *  replacements closed in the year included. */
  disallowed_total?: Money;
  /** The slice deferred into replacement shares still open at the end of
   *  the year. */
  deferred_into_open_basis?: Money;
  /** The slice deferred into shares bought in the next year within 30 days
   *  of a December sale (read from the next year's capture). */
  deferred_into_next_year?: Money;
  /** The part washed against purchases in a retirement account: lost for
   *  good, in no replacement's basis (Rev. Rul. 2008-5). */
  disallowed_by_retirement?: Money;
  /** Sales with any disallowance. */
  pairs_affected?: number;
}

/** One month of the realized figure (`realized.by_month`): USD decimal
 *  strings, zero for a month with no sale. § 1256 gains are already split
 *  60/40 inside the month. */
export interface RealizedMonth {
  /** `YYYY-MM`. */
  month: string;
  short_term: string;
  long_term: string;
  /** Loss § 1091 disallowed on the month's sales. */
  wash_disallowed: string;
}

/** What a set of sales came to, as Form 8949 reads it: USD decimal strings. */
export interface SalesBlock {
  proceeds: string;
  /** What the shares cost, `loss_deferred` included. */
  cost_basis: string;
  gain: string;
  wash_disallowed: string;
  /** Loss disallowed on earlier sales and carried into these shares' basis. */
  loss_deferred: string;
}

/** The § 1256 sales (Form 6781), with the 60/40 split of their gain. */
export interface Section1256Sales extends SalesBlock {
  short_term_gain: string;
  long_term_gain: string;
}

/** A part of the year's sales by character. */
export interface SalesByTerm {
  short_term: SalesBlock;
  long_term: SalesBlock;
  section_1256: Section1256Sales | null;
}

/** One book's sales (`realized.breakdown`): its totals, then each symbol's. */
export interface RealizedBook extends SalesByTerm {
  book: string;
  label: string;
  symbols: (SalesByTerm & { symbol: string })[];
}

/** One split the realized engine applied (`realized.splits`). */
export interface RealizedSplit {
  book: string;
  label: string;
  date: string;
  symbol: string;
  /** The symbol before the split, when the split renamed it. */
  from_symbol?: string | null;
  /** New shares for old: 2 for 1 is `{ new: 2, old: 1 }`. Null when the
   *  rows carried none and none could be derived. */
  ratio?: { new: number; old: number } | null;
  /** True when the ratio was worked out from the share counts. */
  ratio_derived?: boolean;
  held_before?: string;
  removed?: string | null;
  fraction_sold?: string;
  cash_in_lieu?: Money;
  /** What the engine could not reconcile about it, in its own words. */
  problems?: string[];
}

/** The realized engine's § 1091 block — the same shape in `tax estimate`
 *  (`realized.wash_sales`) and `tax export 8949` (`wash_sales`). */
export interface WashSales extends WashTotals {
  /** The "substantially identical" reading the figure uses. */
  identity?: "exact" | "broad";
  /** The part of `disallowed_total` that was itself a loss deferred from an
   *  earlier wash (a chained cascade). */
  chained_disallowed?: Money;
  /** Loss disallowed on an earlier year's sale that raised the basis of
   *  shares sold this year. */
  carried_in?: Money;
  /** Loss disallowed on an earlier year's sale, riding shares still open at
   *  the end of this year (part of `open_cost_basis`). */
  carried_into_open_basis?: Money;
  /** The same book under the broad reading, reported beside the figure and
   *  never folded into it. */
  broad?: WashTotals;
}

/** The realized engine's § 1256 block — the same shape in `tax estimate`
 *  (`realized.section_1256`) and `tax export 8949` (`section_1256`). The net
 *  of the year's closed § 1256 contracts is split 60% long-term / 40%
 *  short-term (IRC § 1256(a)(3)) inside the realized figure; lots open at
 *  the year end are not marked to market. */
export interface Section1256 {
  instruments?: {
    provider: string;
    book: string;
    label: string;
    /** The symbol's root (`SPX`, `/ESZ26`). */
    root: string;
    kind: "broad-based index option" | "futures contract" | "futures option";
    trade_rows: number;
    /** Expiry/assignment rows the lift recognized. */
    non_trade_rows: number;
    closed_slices: number;
    net: Money;
  }[];
  trade_rows?: number;
  non_trade_rows?: number;
  closed_slices?: number;
  /** Form 6781 line 7: the net of the year's closes. */
  net?: Money;
  /** Form 6781 line 9 (60%), in the realized `long_term`. */
  long_term?: Money;
  /** Form 6781 line 8 (40%), in the realized `short_term`. */
  short_term?: Money;
  /** Closes of a lot opened before the year: their prior-year mark
   *  (§ 1256(a)(2)) is not captured, so they run from the original cost. */
  carried_slices?: number;
  carried_net?: Money;
  /** Lots open at the year end, carried as untaxed basis. */
  open_lots?: number;
  open_basis?: Money;
  /** Always false: no capture holds a year-end value to mark them to. */
  mark_to_market_modeled?: boolean;
}

/** How a carried lot gone by the year start most likely left:
 *  `expires_in_year` (an option expiring during the year with no event row,
 *  which can change the year's figure), `unrecorded_route` (shares that left,
 *  or a short whose shares arrived, by a route the order feed does not
 *  record) or `expired_before_year` (an option that expired in an earlier
 *  year; information only). */
export type PhantomClass = "expires_in_year" | "unrecorded_route" | "expired_before_year";

/** Phantom lots totalled; a long lot's basis is its cost, a short's its
 *  proceeds (negative), kept apart. */
export interface PhantomSum {
  lots: number;
  symbols: number;
  quantity: string;
  long_basis: Money;
  short_basis: Money;
}

/** `tax estimate`'s `realized.phantom_lots`: the lots carried in from earlier
 *  years that were gone by the year start, in no figure. */
export interface PhantomLots {
  /** Every lot listed (`lots.length`). */
  count: number;
  /** The lots whose class asks how and when they left. */
  asking: number;
  symbols: number;
  quantity: string;
  long_basis: Money;
  short_basis: Money;
  /** `summary` is the class's engine-worded description, after its count. */
  classes: (PhantomSum & { class: PhantomClass; asks: boolean; summary: string })[];
  /** Per symbol, direction and class, the largest basis first. */
  by_symbol: {
    symbol: string;
    short: boolean;
    class: PhantomClass;
    lots: number;
    quantity: string;
    basis: Money;
    opened_from: string;
    opened_to: string;
    expires: string | null;
    books: { book: string; label: string }[];
  }[];
  lots: {
    provider: string;
    book: string;
    label: string;
    symbol: string;
    short: boolean;
    opened: string;
    quantity: string;
    basis: Money;
    expires: string | null;
    class: PhantomClass;
    /** The years the lot could have left in whose capture predates a feed
     *  (a re-pull may supply its disposition). */
    feed_gap_years: number[];
  }[];
}

/** Form 2441 Part III — the dependent care benefits (W-2 box 10). */
export interface DependentCareBenefits {
  received?: Money;
  grace_used?: Money;
  forfeited?: Money;
  /** Line 15: received + grace used − forfeited. */
  net?: Money;
  expenses?: Money;
  limited_to_expenses?: Money;
  earned_income?: Money;
  spouse_earned_income?: Money;
  limited_to_earned_income?: Money;
  /** Line 21: the § 129 limit ($7,500; $3,750 MFS). */
  exclusion_limit?: Money;
  /** Line 25. */
  excluded?: Money;
  /** Line 26 → 1040 line 1e. */
  taxable?: Money;
}

/** Form 2441 — the child and dependent care credit (`credits.dependent_care`). */
export interface DependentCareCredit {
  qualifying_persons?: number;
  /** True when the scenario left the count at zero and one was assumed. */
  qualifying_persons_assumed?: boolean;
  expenses_paid?: Money;
  /** § 21(c): $3,000 one qualifying person, $6,000 two or more. */
  dollar_limit?: Money;
  /** Part III; null unless benefits were received. */
  benefits?: DependentCareBenefits | null;
  /** Part III lines 29 and 30; null without benefits. */
  limit_after_benefits?: Money | null;
  expenses_after_benefits?: Money | null;
  /** Line 3 (Part III line 31 with benefits). */
  expense_limit?: Money;
  /** Lines 4 and 5. */
  earned_income?: Money;
  spouse_earned_income?: Money;
  /** False on a joint return without `spouse_earned_income`: the
   *  lower-earner limit was not applied. */
  spouse_earned_income_given?: boolean;
  /** Line 6. */
  eligible_expenses?: Money;
  agi?: Money;
  /** Line 8, display percent ("35%") and decimal ("0.35"). */
  rate?: string;
  rate_decimal?: string;
  /** Line 9a. */
  tentative?: Money;
  /** Line 10: 1040 line 18 (tax plus AMT). */
  tax_limit?: Money;
  /** Line 11 → Schedule 3 line 2. */
  credit?: Money;
  barred_mfs?: boolean;
}

/** One student on Form 8863 Part III. */
export interface EducationStudent {
  label?: string;
  /** aotc | llc */
  credit?: string;
  qualified_expenses?: Money;
  tax_free_assistance?: Money;
  /** Line 27 (AOTC, at most $4,000) or line 31 (LLC). */
  adjusted_expenses?: Money;
  /** Line 30; zero for a Lifetime Learning student. */
  aotc?: Money;
}

/** Form 8863 — the education credits (`credits.education`). */
export interface EducationCredits {
  students?: EducationStudent[];
  /** True when `education_expenses_paid` was read as one LLC student. */
  implied_student?: boolean;
  magi?: Money;
  phaseout_start?: Money;
  phaseout_end?: Money;
  /** Lines 6 / 16 as a decimal ("0.5"). */
  phaseout_fraction?: string;
  aotc_tentative?: Money;
  aotc_after_phaseout?: Money;
  /** Line 8 → 1040 line 29. */
  aotc_refundable?: Money;
  aotc_nonrefundable?: Money;
  llc_expenses?: Money;
  llc_capped?: Money;
  llc_tentative?: Money;
  llc_after_phaseout?: Money;
  /** 1040 line 18 less the care credit. */
  tax_limit?: Money;
  /** Line 19 → Schedule 3 line 3. */
  nonrefundable?: Money;
  barred_mfs?: boolean;
}

/** What a run did about recording the estimate (`snapshot` in `tax estimate
 *  --json`; docs/estimation.md, "The `snapshot` outcome"). */
export interface SnapshotOutcome {
  /** True only when this run wrote a record. */
  written: boolean;
  /** What wrote it, or would have: `estimate`, `snapshot`. */
  trigger: string;
  /** The record just written; when nothing was written because the newest
   *  record holds this estimate, that record. Absent with `error`. */
  path?: string;
  /** The newest record, when it holds this estimate and nothing was written. */
  unchanged_since?: string;
  /** Why the automatic record failed. `--snapshot` fails the run instead. */
  error?: string;
}

/** `tax estimate` (schema tax-estimate/v1) — the live current-year projection.
 *  Only the fields the Overview reads are typed; the DTO carries more. The
 *  exception is `realized`, typed in full as the contract of the realized
 *  block and its `wash_sales` (shared with `tax export 8949`). */
export interface Estimate {
  schema: string;
  tax_year: number;
  as_of: string;
  filing_status?: string;
  /** "married filing jointly". */
  filing_status_label?: string;
  scenario_path?: string;
  /** Above-the-line adjustments (Schedule 1 Part II). */
  adjustments?: {
    hsa?: { deductible?: Money };
    student_loan_interest?: { deductible?: Money };
    ira?: { deductible?: Money } | null;
    /** Half the Schedule SE tax (Schedule 1 line 15). */
    self_employment_tax?: Money;
    total?: Money;
  };
  /** Taxable income, and the parts taxed at ordinary and capital-gain rates. */
  taxable_income?: { total?: Money; ordinary?: Money; preferential?: Money };
  /** The 0.9% Additional Medicare Tax and the 3.8% net investment income tax. */
  surtaxes?: {
    additional_medicare?: { rate?: string; threshold?: Money; liability?: Money; withheld?: Money };
    niit?: {
      rate?: string;
      threshold?: Money;
      net_investment_income?: Money;
      magi_over_threshold?: Money;
      base?: Money;
      liability?: Money;
    };
  };
  income?: {
    wages?: Money;
    /** Form 2441 line 26 → 1040 line 1e: dependent care benefits over what
     *  is excludable, taxed as wages beside the box-1 `wages`. */
    taxable_dependent_care_benefits?: Money;
    /** 1040 line 1z: `wages` plus `taxable_dependent_care_benefits`. */
    total_wages?: Money;
    interest?: Money;
    /** 1040 line 2a (1099-INT box 8, 1099-DIV box 12): reported, never
     *  taxed federally, and in no total. */
    tax_exempt_interest?: Money;
    /** 1099-DIV box 1a, a fund's short-term capital-gain distributions in it. */
    ordinary_dividends?: Money;
    qualified_dividends?: Money;
    schedule_e_net?: Money;
    /** Every business's Schedule C line 31 (Schedule 1 line 3). */
    schedule_c_net?: Money;
    /** Each rental worksheet: its Schedule E lines, depreciation and net
     *  (before the passive loss limit). They sum to `schedule_e_net`. */
    rental?: RentalLine[];
    /** Added in tax-engine: box-1 wages and box-2 withholding line by line,
     *  per earner and kind of source. They sum to `wages` and
     *  `payments.federal_withholding_ytd`. Absent from an older engine. */
    wages_by_source?: WageLine[];
    /** Each earner's Social Security wages (W-2 boxes 3 and 7, summed over
     *  every W-2), beside the box-1 lines (tax-engine #28). */
    social_security_wages?: SocialSecurityWages[];
    capital?: {
      net_total?: Money;
      short_term_gains?: Money;
      long_term_gains?: Money;
      short_term_net?: Money;
      long_term_net?: Money;
      /** The parts of the net taxed at ordinary and at capital-gain rates. */
      ordinary_component?: Money;
      preferential_component?: Money;
      loss_cap?: Money;
      /** Long-term capital-gain distributions (1099-DIV box 2a, Schedule D
       *  line 13), inside the long-term net and so inside `net_total`. */
      capital_gain_distributions?: Money;
      /** Prior-year carryover APPLIED in this year's netting, by character. */
      short_term_carryforward_applied?: Money;
      long_term_carryforward_applied?: Money;
      /** The slice of a net loss deducted against ordinary income this year —
       *  min(net loss, the annual cap), so it equals the cap only when the
       *  loss exceeds it. */
      deductible_loss?: Money;
      /** Loss carried to next year, split by character (Schedule D). */
      short_term_carryforward_to_next_year?: Money;
      long_term_carryforward_to_next_year?: Money;
    };
    /** § 469 passive-activity-loss treatment of the rental Schedule E. */
    passive?: {
      rental_net?: Money;
      /** Suspended passive loss carried IN from prior years (the opening
       *  balance the scenario supplies — e.g. last year's Form 8582). */
      prior_suspended?: Money;
      /** § 469(i) special allowance in force after the MAGI phaseout. */
      special_allowance?: Money;
      /** The modified AGI the § 469(i) phaseout reads. */
      allowance_magi?: Money;
      /** What reached AGI this year (negative = a deducted loss). */
      allowed?: Money;
      /** Passive loss suspended and carried forward (a "banked" deferred deduction). */
      suspended_carryforward?: Money;
      /** True when the rental is non-passive (real-estate professional). */
      non_passive?: boolean;
      /** True when the rental was disposed of this year (§ 469(g) release). */
      disposed?: boolean;
      /** Passive loss made non-passive by the disposition (prior suspended +
       *  this year's own loss); zero without a release. */
      released?: Money;
      /** The structured `rental_sale` outcome under the converted-residence
       *  dual basis: the amount realized against the gain basis (cost −
       *  depreciation) and the loss basis (lesser of cost / FMV at conversion
       *  − depreciation), the zone it lands in, the § 1231 gain (long-term,
       *  with its unrecaptured § 1250 slice) or ORDINARY loss, whether the
       *  sale releases the suspended passive losses (false = related party),
       *  and the sale-year depreciation proration. Null without a sale block. */
      sale?: {
        amount_realized?: Money;
        gain_basis?: Money;
        loss_basis?: Money;
        fmv_used?: boolean;
        zone?: "gain" | "loss" | "neither";
        gain?: Money;
        loss_1231?: Money;
        /** A related-party loss § 267(a)(1) disallows (never deducted). */
        disallowed_loss_267?: Money;
        unrecaptured_1250?: Money;
        included?: boolean;
        releases_passive_losses?: boolean;
        depreciation?: {
          close_date?: string;
          full_year?: Money;
          half_months?: number;
          prorated?: Money;
        } | null;
        /** The closing statement's prorations settled: each credit with its
         *  origin and basis, and what they do to the cash at close and the
         *  § 1001 amount realized. Null when there is nothing to settle. */
        closing?: {
          contract?: Money;
          property_tax_credit_to_seller?: ClosingCredit;
          property_tax_credit_to_buyer?: ClosingCredit;
          rent_credit_to_buyer?: ClosingCredit;
          deposits_transferred?: ClosingCredit;
          buyer_share_seller_paid?: Money;
          seller_share_buyer_pays?: Money;
          amount_realized_adjustment?: Money;
          amount_realized?: Money;
          amount_realized_basis?: string;
          cash_adjustment?: Money;
          notes?: string[];
        } | null;
      } | null;
    };
    /** The net § 1231 ordinary loss (already off gross income). */
    section_1231_loss?: Money;
    /** Form 4797 Part I: the sale netted with the year's other § 1231
     *  items, the § 1231(c) five-year lookback, and the ledger the next
     *  year opens with (keyed `ty<YYYY>`). */
    section_1231?: {
      sale_gain?: Money;
      sale_loss?: Money;
      other?: Money;
      net?: Money;
      lookback_total?: Money;
      lookback?: { year: number; available: Money; recaptured: Money }[];
      recaptured?: Money;
      long_term?: Money;
      ordinary?: Money;
      unrecaptured_1250?: Money;
      losses_to_next_year?: Record<string, Money>;
    };
    gross?: Money;
    agi?: Money;
  };
  /** Standard-vs-itemized, and the charitable-bunching opportunity. */
  deduction?: {
    chosen?: string;
    standard?: Money;
    itemized?: {
      medical_paid?: Money;
      medical_floor?: Money;
      medical_deductible?: Money;
      salt_paid?: Money;
      salt_cap?: Money;
      salt_deductible?: Money;
      mortgage_interest?: Money;
      charitable_paid?: Money;
      charitable_floor?: Money;
      charitable_deductible?: Money;
      total?: Money;
    };
    amount?: Money;
    /** When taking the standard: would bunching two years of charitable itemize? */
    bunching?: {
      suggested?: boolean;
      headroom?: Money;
      two_year_saving?: Money;
    };
  };
  /** The tax computation itself — the Overview renders the ordinary bracket
   *  ladder (each row sums into `ordinary`; the engine guarantees it). */
  tax?: {
    ordinary?: Money;
    ordinary_bands?: BracketBand[];
    /** The tax on the part taxed at capital-gain rates, band by band. */
    preferential?: Money;
    preferential_bands?: BracketBand[];
    before_credits?: Money;
    /** Null when there is no ordinary income at all. */
    marginal_ordinary_rate?: string | null;
  };
  /** Liability over its income bases; null when a base is not positive. */
  effective_rate?: EffectiveRate;
  /** Next-dollar rates by income character — the asset-location numbers,
   *  finite-differenced through the whole engine. Labels/notes/method are
   *  ENGINE prose, rendered verbatim (#46 lesson). */
  next_dollar?: NextDollar;
  /** Form 6251, simplified: AMTI and the AMT (`amount`, Schedule 2 line 1). */
  amt?: {
    amti?: Money;
    addback?: Money;
    /** Form 6251 line 2g: private activity bond interest (1099-DIV box 13,
     *  1099-INT box 9) — the fund catalog's published shares of the pulled
     *  tax-exempt interest, or a filed form's figure. */
    private_activity_bond_interest?: Money;
    exemption?: Money;
    base?: Money;
    tentative?: Money;
    amount?: Money;
    /** Tax-exempt interest whose private-activity share is unknown, each
     *  fund named, and the AMT counting all of it. Absent when there is
     *  none or a recorded figure owns line 2g. */
    private_activity_unknown?: {
      /** The tax-exempt interest of unknown share (not the year's whole
       *  `tax_exempt_interest`). Its prose is the
       *  `amt_private_activity_unknown` warning's message. */
      unknown_amount?: Money;
      named?: string[];
      amt_if_all_preference?: Money;
    };
  };
  /** The credits: the Child Tax Credit through Schedule 8812 (the
   *  phaseout, the nonrefundable part used against tax, and the refundable
   *  remainder), Form 2441 and Form 8863. */
  credits?: {
    /** Schedule 3 line 1: `path` is none | direct (the § 904(j) election,
     *  no Form 1116) | form_1116 (over the limit: no credit taken). `note`
     *  is ENGINE prose, rendered verbatim; null without foreign tax. */
    foreign_tax?: {
      paid?: Money;
      limit?: Money;
      path?: string;
      credit?: Money;
      not_credited?: Money;
      note?: string | null;
    };
    child_tax_credit?: {
      children?: number;
      claimed?: Money;
      phaseout_reduction?: Money;
      after_phaseout?: Money;
      /** Schedule 8812 line 13: regular tax plus AMT. */
      tax_limit?: Money;
      /** The nonrefundable credit (1040 line 19). */
      allowed?: Money;
      limited_by_tax?: boolean;
      /** Schedule 8812 Part II: the refundable Additional Child Tax Credit
       *  (1040 line 28). `social_security` is null unless Part II-B (three
       *  or more children) was reached. */
      additional?: {
        unused?: Money;
        refundable_cap?: Money;
        capped?: Money;
        earned_income?: Money;
        earned_income_over_threshold?: Money;
        earned_income_limit?: Money;
        social_security?: {
          social_security_tax?: Money;
          medicare_tax?: Money;
          additional_medicare_withheld?: Money;
          total?: Money;
          earned_income_credit?: Money;
          net?: Money;
        } | null;
        refundable_limit?: Money;
        amount?: Money;
        /** none | refundable_cap | earned_income | social_security */
        limited_by?: string;
      };
    };
    /** Form 2441 line by line; null without care expenses or benefits. */
    dependent_care?: DependentCareCredit | null;
    /** Form 8863 line by line; null without education expenses. */
    education?: EducationCredits | null;
    /** Schedule 3 line 8 → 1040 line 20: the foreign tax credit, the care
     *  credit and the nonrefundable education credits. */
    other_nonrefundable?: Money;
    /** 1040 line 29: the refundable American Opportunity credit. */
    refundable_aotc?: Money;
  };
  /** Form 1040 line 24, before the refundable credit. */
  total_tax?: Money;
  /** `total_tax` less the refundable credits (the ACTC and the refundable
   *  American Opportunity credit). */
  total_liability?: Money;
  balance?: { kind?: string; amount?: Money; signed?: Money };
  payments?: {
    federal_withholding_ytd?: Money;
    planned_additional_withholding?: Money;
    withholding_total?: Money;
    /** Additional Medicare Tax withheld (W-2 box 6 over the regular
     *  Medicare rate), part of the withholding credit. */
    additional_medicare_withheld?: Money;
    /** Federal income tax withheld from dividends and interest (1099 box 4,
     *  1040 line 25b), inside the withholding credit. */
    backup_withholding?: Money;
    /** Federal income tax withheld from retirement distributions (Form
     *  1099-R box 4, 1040 line 25b), inside the withholding credit. Absent
     *  from older CLIs. */
    retirement_withholding?: Money;
    total?: Money;
    /** The refundable credits — the ACTC (1040 line 28) and the refundable
     *  American Opportunity credit (line 29) — netted in `total_liability`,
     *  so not part of `total`. */
    refundable_credits?: Money;
    /** `total` + `refundable_credits`: 1040 line 33. */
    total_with_refundable_credits?: Money;
    /** The scenario's structured rest-of-year withholding plan, projected —
     *  the regular/extra split behind the planned figure. Null/absent when the
     *  scenario carries no `withholding_plan`. */
    withholding_plan?: {
      remaining_checks?: number;
      per_check_regular?: Money;
      per_check_extra?: Money;
      remaining_regular?: Money;
      remaining_extra?: Money;
      remaining_total?: Money;
      /** The planned_additional_withholding lump the plan superseded ($0 when
       *  none was set); the CLI warns `withholding_plan_overrides_lump`. */
      superseded_lump?: Money;
    } | null;
  };
  safe_harbor?: {
    status?: string;
    required?: Money;
    /** What has been paid or withheld toward the floor by year end. */
    projected_payments?: Money;
    /** The four installments, each with what is due by it and what to pay
     *  (`status`: waived | upcoming | met | short). */
    schedule?: Array<{
      due?: string;
      cumulative_required?: Money;
      cumulative_credited?: Money;
      status?: string;
      pay?: Money;
    }>;
    schedule_total?: Money;
    shortfall?: Money;
    binding?: { id?: string; label?: string };
    /** The verdict explained in ENGINE-owned prose parts. The UI renders the
     *  sentences verbatim (never paraphrases a tax rule — the #46 lesson) and
     *  lays out the figures around them. Absent from older CLIs. */
    explain?: {
      rule?: {
        /** prior_year_110 | prior_year_100 | current_year_90 */
        id?: string;
        text?: string;
        multiplier?: string;
        prior_year_tax?: Money | null;
        prior_year_agi?: Money | null;
      };
      floor?: Money;
      /** Projected end-of-year withholding, decomposed; rows sum to `total`. */
      projected_withholding?: {
        ytd?: Money;
        remaining_regular?: Money;
        remaining_extra?: Money;
        planned_lump?: Money;
        additional_medicare?: Money;
        /** Backup withholding (1099 box 4). Absent from older CLIs. */
        backup?: Money;
        /** Withheld from retirement distributions (1099-R box 4). Absent
         *  from older CLIs. */
        retirement?: Money;
        total?: Money;
      };
      /** What the floor lacks counting withholding alone (§ 6654(g)-even). */
      shortfall_after_withholding?: Money;
      /** Per-remaining-check raise that closes the shortfall — present only
       *  when short and the scenario's plan supplies the check count. */
      per_check_equivalent?: Money | null;
      withholding_timing_note?: string;
    };
    /** Form 2210 Schedule AI beside the regular installments, with the
     *  § 6654 penalty under each. Absent from older CLIs. */
    annualized?: {
      columns?: Array<{
        period_end?: string;
        months?: number;
        factor?: string;
        applicable_pct?: string;
        annualized_agi?: Money;
        annualized_taxable_income?: Money;
        annualized_tax?: Money;
        cumulative_target?: Money;
        prior_required?: Money;
        annualized_installment?: Money;
        regular_installment?: Money;
        carried_reduction?: Money;
        regular_with_recapture?: Money;
        required?: Money;
        projected?: boolean;
      }>;
      figures?: Array<{
        field?: string;
        /** dated | partly_dated | prorated */
        basis?: string;
        source?: string | null;
        through?: string | null;
        undated?: Money;
      }>;
      penalty?: {
        regular?: { total?: Money; rows?: PenaltyRow[] };
        annualized?: { total?: Money; rows?: PenaltyRow[] };
        savings?: Money;
        lowers_penalty?: boolean;
        through?: string;
        waived?: boolean;
      };
      explain?: string;
    } | null;
  };
  /** Massachusetts part-year layer (Form 1-NR/PY) — present only when the
   *  scenario carries an `ma` block. Separate from the federal totals above
   *  (its balance does not fold into `balance`/`safe_harbor`). */
  ma?: {
    resident_days?: number;
    days_in_year?: number;
    flat_income?: Money;
    short_term_gains?: Money;
    /** MA's capital loss ordering (M.G.L. c. 62 § 2(c)(2), (4)): the nets
     *  (signed), what each loss reduced, and the carryforwards to next year. */
    capital_losses?: {
      short_term_net?: Money;
      long_term_net?: Money;
      short_term_carried_in?: Money;
      long_term_carried_in?: Money;
      short_term_against_interest_dividends?: Money;
      short_term_against_long_term?: Money;
      long_term_against_short_term?: Money;
      long_term_against_interest_dividends?: Money;
      offset_limit?: Money;
      short_term_carryforward_to_next_year?: Money;
      long_term_carryforward_to_next_year?: Money;
    };
    exemptions?: Money;
    flat_taxable?: Money;
    flat_tax?: Money;
    short_term_tax?: Money;
    surtax?: Money;
    total_tax?: Money;
    /** Form 1-NR/PY line 42a: MA tax withheld on the W-2s — the scenario's
     *  `ma.withholding`, the same name and meaning. */
    withholding?: Money;
    /** Form 1-NR/PY line 42b: MA tax withheld on the 1099s — the scenario's
     *  `ma.withholding_1099`. Absent from older CLIs. */
    withholding_1099?: Money;
    /** `withholding + withholding_1099`, the payments the balance nets.
     *  Output only: no scenario figure has this name, so never write it back.
     *  Absent from older CLIs. */
    withholding_total?: Money;
    balance?: { kind?: string; amount?: Money };
  };
  /** Realized gains computed from the captured trades — present only when a
   *  trades capture exists for the year. A cross-check of the scenario's
   *  capital-gain figures, not an input to the totals. */
  realized?: {
    short_term?: Money;
    long_term?: Money;
    /** The year's return of capital: the broker's basis checked in the
     *  positions captures, and the sales of shares held when it was paid
     *  (their trade-price basis does not reflect it). Absent when the
     *  income captures read and hold none. */
    return_of_capital?: ReturnOfCapitalChecks & {
      sold?: ReturnOfCapitalSale[];
    };
    trades?: number;
    matched_pairs?: number;
    unmatched_closes?: number;
    excluded_cash_flow?: Money;
    open_cost_basis?: Money;
    unresolved_options?: Money;
    unresolved_option_lots?: number;
    wash_sales?: WashSales;
    section_1256?: Section1256;
    /** The figure by month, January first: 12 entries that add up to
     *  `short_term` and `long_term`. Absent from engines before it. */
    by_month?: RealizedMonth[];
    /** The figure by book and symbol; the books add up to it. Absent from
     *  engines before it. */
    breakdown?: RealizedBook[];
    skipped_invalid?: number;
    sign_violations?: number;
    /** Each split the books' rows carried, as the engine applied it. Absent
     *  from engines before it. */
    splits?: RealizedSplit[];
    /** The book ids the figure is computed from: one per provider, and one
     *  (`<provider>:<account>`) per further account of a provider. */
    providers?: string[];
    /** Each book with its label: the provider's display name, and for a
     *  further account its nickname or kind — never the account number. */
    books?: { book: string; label: string }[];
    /** Runs of shares open at the end of the year (one basis, one holding
     *  period each). */
    open_lots?: number;
    /** Lots carried in from earlier years that were gone by the year start
     *  (in no figure): those the positions capture ruled out, closed at the
     *  year boundary as an unknown disposition, and the options that
     *  expired before the year with no closing row. */
    phantom_lots?: PhantomLots;
    /** Per provider: which earlier years' captures supplied lots, and the
     *  year whose capture is missing (where the lot history stops). */
    history?: {
      /** The provider CLI. */
      provider: string;
      /** The book id, and how it is shown. */
      book?: string;
      label?: string;
      from_year: number | null;
      missing_year: number | null;
      missing_unreadable: boolean | null;
      prior_lots_closed: number;
      unmatched_closes: number;
      next_year_openings: number;
      /** The next year's capture: read, missing or unreadable. */
      next_year: "read" | "missing" | "unreadable" | null;
      /** The positions capture the carried lots were checked against. */
      holdings_as_of?: string | null;
      /** The lots closed as an unknown disposition: symbols, quantity and
       *  net basis (long cost less short proceeds). */
      phantom_symbols?: number;
      phantom_quantity?: string;
      phantom_basis?: Money;
      /** The read years whose capture predates a feed the provider
       *  registers, with the feeds' schemas. */
      feed_gaps?: { year: number; feeds: string[] }[];
      /** Carried symbols nothing could check. */
      unverified_symbols?: number | null;
      /** Why, once per cause. */
      unverified_reasons?:
        | (
            | "no_capture"
            | "outside_coverage"
            | "no_per_symbol_feed"
            | "page_capped"
            | "unreadable"
            | "no_option_feed"
            | "unkeyed_option_row"
            | "unparsed_quantity"
            | "undated_trade"
            | "no_account_tags"
          )[]
        | null;
    }[];
  };
  /** Schedule C, one entry per business (tax-engine #25). Absent from an
   *  older engine. */
  business?: ScheduleCBusiness[];
  /** Schedule SE, one entry per person with a business, and Form 8959
   *  Part II (tax-engine #27). */
  schedule_se?: ScheduleSE | null;
  /** The § 199A worksheet (Form 8995 or 8995-A), every business together. */
  qbi?: QbiWorksheet | null;
  /** Form 4562's year-wide § 179 limits, across every business. */
  form_4562?: {
    section_179?: {
      dollar_limit?: Money;
      business_income_limit?: Money;
      elected?: Money;
      allowed?: Money;
      carryover?: Money;
    } | null;
  } | null;
  /** Provenance stamped by `tax pull`: which provider each figure came from and
   *  the date it was pulled, so the UI can show how stale the inputs are. Keyed
   *  by scenario field. Absent for a fully hand-maintained scenario. */
  pulled?: Record<string, { provider?: string; as_of?: string }>;
  /** Every input figure's trail, keyed by figure path (`wages`,
   *  `schedule_e.0.depreciation`) — `sourced` (the hand ledger), `pulled`
   *  (a machine stamp), `sourced-stale` (a ledger entry the file moved past)
   *  or `none`. The UI renders a trail verbatim behind an InfoTip and
   *  nothing at all for `none` (the doctor flags those). */
  provenance?: Record<string, FigureTrail>;
  /** The engine's honesty contract: code-tagged caveats naming exactly what
   *  wasn't modeled or is pending. The UI quotes these verbatim (branching on
   *  `code`) rather than paraphrasing tax caveats it doesn't own. */
  warnings?: { code?: string; message?: string }[];
  /** The scenario carries a per-spouse `filing_split`, so `tax estimate
   *  --split` has a comparison to run. */
  has_filing_split?: boolean;
  /** Absent when the run recorded nothing and tried nothing (`--no-snapshot`,
   *  `--as-of`, `--no-rental-projection`). */
  snapshot?: SnapshotOutcome;
}

/** Where one return's ordinary ladder stops (`tops_out`). The rates are
 *  engine-formatted display percents; `bracket_up_to`, `room_in_bracket` and
 *  `next_rate` are null in the unbounded top bracket. */
export interface LadderTop {
  rate: string;
  rate_decimal?: string;
  ordinary_income: Money;
  bracket_from: Money;
  bracket_up_to: Money | null;
  room_in_bracket: Money | null;
  next_rate: string | null;
  next_rate_decimal?: string | null;
}

/** One return in the filing-status comparison. */
export interface SplitReturn {
  filing_status: string;
  agi?: Money;
  taxable_income?: Money;
  ordinary_income?: Money;
  ordinary_tax?: Money;
  ordinary_bands?: BracketBand[];
  marginal_ordinary_rate?: string | null;
  marginal_ordinary_rate_decimal?: string | null;
  /** Null when the return has no ordinary taxable income. */
  tops_out?: LadderTop | null;
  total_liability?: Money;
  warnings?: { code?: string; message?: string }[];
}

/** `tax estimate --split` (schema tax-filing-status/v1): one joint return vs
 *  two separate ones, the verdict, and the comparison-level caveats. */
export interface FilingStatusComparison {
  schema: string;
  tax_year: number;
  as_of: string;
  mfj: SplitReturn;
  mfs: {
    spouse_a: SplitReturn;
    spouse_b: SplitReturn;
    combined_total_liability: Money;
  };
  mfs_minus_mfj: Money;
  /** mfj | mfs | equal. */
  cheaper: string;
  savings: Money;
  caveats: { code: string; message: string }[];
}

/** One year's amount in `tax estimate --income`, and what it was read from. */
export interface IncomeCell {
  amount: Money;
  /** return (a filed Schedule B) | capture | scenario | estimate (this year's projection). */
  from: "return" | "capture" | "scenario" | "estimate";
  /** The data-root file(s) the amount was read from, comma-separated. */
  file: string;
  /** The date the evidence runs to (a capture's as_of, the newest pay date). */
  through: string | null;
  /** The amount is the year so far, not the whole year. */
  partial: boolean;
}

/** The current year against the latest earlier year with a cell. A partial
 *  current year carries `share_of_prior` only (`percent` is null). */
export interface IncomeChange {
  from_year: number;
  delta: Money;
  share_of_prior: string | null;
  percent: string | null;
  partial: boolean;
}

export type IncomeKind = "wages" | "interest" | "dividends" | "capital_gains" | "rental";

export interface IncomeTotalRow {
  /** An IncomeKind for `totals`; agi | total_tax | total_payments for `filed`. */
  key: string;
  label: string;
  by_year: Record<string, IncomeCell>;
  change: IncomeChange | null;
}

export interface IncomeSourceRow {
  /** `entity:<id>`, `provider:<cli>`, `payer:<name>`, `property:<label>`, … */
  key: string;
  name: string;
  entity: string | null;
  kind: IncomeKind;
  by_year: Record<string, IncomeCell>;
  change: IncomeChange | null;
}

export interface IncomeMonth {
  /** YYYY-MM */
  month: string;
  wages: Money;
  /** `rows` (stored stubs), `back-projected` (the pay calendar's estimate
   *  before the oldest stored stub) or `unknown` (no stub to date them;
   *  `wages` holds only what other stubs date to the month). */
  wages_basis: "rows" | "back-projected" | "unknown";
  /** `wages_basis` is `back-projected`. */
  estimated: boolean;
  interest: Money;
  dividends: Money;
  capital_gains: Money;
  total: Money;
}

/** `tax estimate --income` (`tax-income-history/v1`). */
export interface IncomeHistory {
  schema: string;
  tax_year: number;
  as_of: string;
  years: number[];
  totals: IncomeTotalRow[];
  filed: IncomeTotalRow[];
  sources: IncomeSourceRow[];
  months: IncomeMonth[];
  month_files: string[];
  month_notes: string[];
  caveats: { code: string; message: string }[];
  warnings: { code: string; message: string }[];
}

/** `tax next` (schema tax-next/v1) — the ranked next-best-actions digest.
 *  `amount`'s meaning depends on `id` (payment to send / balance owed /
 *  outstanding principal / tax the realized gains add / estimated saving /
 *  remaining room) — branch on the
 *  id before interpreting it. An empty `actions` is a legitimate answer. */
export interface NextDigest {
  schema: string;
  tax_year: number;
  as_of: string;
  actions: {
    id: string;
    title: string;
    detail: string;
    amount?: Money | null;
    due?: string | null;
  }[];
}

/** `tax forms` (schema tax-forms/v1) — the Form 1040 line preview: the
 *  estimate's figures on the return lines they'd be reported on. A
 *  verification aid, NOT a filable return (see the warnings). */
export interface FormsPreview {
  schema: string;
  tax_year: number;
  as_of: string;
  lines: FormLine[];
  /** The trail of every figure a line names, keyed by path — the records
   *  `tax estimate --why <path>` prints. */
  provenance?: Record<string, FigureTrail>;
  warnings?: { code?: string; message?: string }[];
}

/** One mapped return line. `paths` are the scenario figures it is read from
 *  that carry a trail; a computed line (a total, the tax) names none. */
export interface FormLine {
  form: string;
  line: string;
  label: string;
  /** Null on a decimal line. */
  amount?: Money | null;
  /** A line that holds a ratio, not dollars (Form 8606 line 10): six
   *  places, e.g. `"0.130435"`. Null otherwise. */
  decimal?: string | null;
  paths?: string[];
}

/** `tax optimize` (schema tax-optimize/v1) — each captured debt's after-tax
 *  paydown return, ranked, versus a benchmark investment return. Rates are
 *  preformatted percent strings (e.g. `"6.125%"`). */
export interface Optimize {
  schema: string;
  tax_year: number;
  marginal_rate?: string;
  invest_return?: string;
  debts?: Array<{
    provider: string;
    interest_treatment: string;
  /** True when the APR is blended over only the RATED loans of a multi-loan
   *  book (some balances carried no rate). */
  apr_partial?: boolean;
    apr: string;
    deductible_share: string;
    after_tax_rate: string;
    /** `"pay_down"` (beats the benchmark) or `"invest"`. */
    verdict: string;
    principal_balance?: Money;
  }>;
  skipped?: Array<{ provider: string; reason: string }>;
}

/** An entry of `tax entities list` (schema tax-entity-list/v1). Mirrors the
 *  serde `Entity` struct in src-tauri/src/store.rs — the DTO serializes the
 *  struct, not the CLI's human-table columns. */
export interface Entity {
  id: string;
  name: string;
  kind: string;
  /** Form types expected, e.g. ["1099-INT", "1099-DIV"]; may be empty. */
  expected_forms: string[];
  /** Other names the tree files this entity under; absent when none. */
  aliases?: string[];
  /** Own-name words that must not claim a file alone; absent when none. */
  exclude_tokens?: string[];
  /** active | winding-down | closed. */
  status: string;
  /** Tax years this entity appeared on a return / sent documents. */
  years_seen?: number[];
  /** Family CLI mapped to fetch this entity's docs (e.g. "pmac"); absent =
   *  unmapped. */
  source_cli?: string;
  source_profile?: string;
  notes?: string;
  /** The issuer's EIN (NN-NNNNNNN); absent when unregistered. */
  ein?: string;
  /** Whose return the entity belongs to; absent = unattributed. */
  owner?: "taxpayer" | "spouse" | "joint";
  /** A joint entity's taxpayer percent; absent = an even split. */
  taxpayer_share?: string;
}

export interface EntityList {
  schema: string;
  count: number;
  entities: Entity[];
}

/** One provider's stored financial position (`tax positions`, schema
 *  tax-positions/v1). A discriminated union on `kind`, mirroring the backend's
 *  `PositionKind`, so a debt figure can't be read off an asset row (or vice
 *  versa) without the compiler noticing. Absent keys are omitted, so every figure
 *  is optional and read defensively. */
export interface PositionBase {
  provider: string;
  kind: string;
  as_of: string;
  /** The linking entity's status (null when no entity links the provider). */
  entity_status?: "active" | "winding-down" | "closed" | null;
  /** The entity is winding-down/closed: `tax pull` no longer captures it, so
   *  this is the last reading kept by design — never an age warning. */
  stale_by_status?: boolean;
  age_days?: number | null;
  /** Older than `age_threshold_days` and still actively captured. */
  age_warning?: boolean;
  /** The account's cadence threshold: by the linked entity's kind
   *  (`age_basis`, e.g. "brokerage"), else by the position kind. */
  age_threshold_days?: number;
  age_basis?: string;
  /** The latest reading shows the account empty (zero balance, no
   *  positions): the trailing run of empty readings. Null otherwise. */
  emptied?: EmptiedRun | null;
  /** The wind-down verdict for an emptied account (null when not emptied). */
  wind_down?: WindDown | null;
  /** Advisory: `wind_down.verdict === "suggested"`. Nothing changes the
   *  status but the owner. */
  wind_down_suggested?: boolean;
}

/** One verdict, rendered alike by `tax positions`, `tax doctor` and here. */
export interface WindDown {
  verdict: "suggested" | "inactive" | "unlinked" | "trade-after" | "too-short";
  reason: string;
  /** Every active entity a suggestion names, each with its command. */
  entities: { id: string; name: string; command: string }[];
}

export interface EmptiedRun {
  since: string;
  latest: string;
  span_days: number;
  readings: number;
  /** The latest captured trade after `since` — the account is in use. */
  trade_after: string | null;
}

/** A debt position (student loans, a mortgage) — `loan-summary/v1` figures. */
export interface DebtPosition extends PositionBase {
  /** Multi-loan blend extras: per-loan low/high, and a partial marker when
   *  some positive-balance loans carried no rate (the blend covers only the
   *  rated slice). */
  interest_rate_low?: string;
  interest_rate_high?: string;
  interest_rate_partial?: boolean;
  kind: "debt";
  loan_count?: number;
  principal_balance?: Money;
  accrued_interest?: Money;
  payoff_amount?: Money;
  interest_rate?: string;
  repayment_plan?: string;
  next_payment?: { amount?: Money; due_date?: string };
  /** Mortgage-shape fields (a mortgage servicer fills these; a student loan
   *  doesn't). `escrow_balance` is the property-tax + insurance reserve. */
  amount_due?: Money;
  escrow_balance?: Money;
  monthly_principal_interest?: Money;
  maturity_date?: string;
  /** True when there is positive unpaid/accrued interest — a paydown candidate. */
  paydown_candidate?: boolean;
}

/** An asset position (a brokerage like M1) — `net-worth/v1` figures. `assets` is
 *  the gross balance HELD (what the assets column sums); `net_worth` is net of
 *  the provider's own internal borrowing (M1 Borrow/margin) — kept distinct so
 *  the two bases are never conflated. */
export interface AssetPosition extends PositionBase {
  kind: "asset";
  assets?: Money;
  net_worth?: Money;
  asset_ratio?: string;
  /** Per-account rows; `name` when the provider lists the account by name
   *  (m1f's investment accounts, one row each since m1-cli 0.2.0). */
  /** `savings: "education"` marks a § 529 account: education savings, not
   *  retirement money and not spendable cash. */
  accounts?: { type?: string; name?: string; total?: Money; savings?: "education" }[];
  /** Per-symbol feed figures (schw/rhd/alp): row count and the sum of the
   *  VALUED rows (absent when no row carries a value); partial flags a feed
   *  publishing quantities without values. */
  holdings_count?: number;
  holdings_value?: Money;
  holdings_value_partial?: boolean;
}

/** The permissive `PositionBase` member keeps a snapshot with an unrecognized
 *  `kind` representable (the backend deliberately preserves such rows) so the UI
 *  can render a fallback card rather than dropping it. The explicit
 *  `p is DebtPosition` / `p is AssetPosition` filters still narrow for free. */
export type PositionProvider = DebtPosition | AssetPosition | PositionBase;

export interface Positions {
  schema: string;
  count: number;
  providers: PositionProvider[];
}

/** `tax note list` (schema tax-notes/v1) — the year's notes file content. */
export interface Notes {
  schema: string;
  year: number;
  path: string;
  content: string;
}

/** Where a hand figure came from — `<kind>:<ref>` as `tax note figure`
 *  recorded it (`kind` is document | cli | owner | computed). */
export interface SourceRef {
  kind: string;
  ref: string;
}

/** One superseded ledger entry (`sources.<path>.history[]`; the wire order
 *  is oldest first — the tip shows newest first). */
export interface HistoryEntry {
  value: string;
  source: SourceRef;
  rationale: string;
  recorded_on: string;
  session?: string;
}

/** A `sources` ledger entry: the live record plus every one it replaced and
 *  the decision ids it follows from. */
export interface SourceEntry extends HistoryEntry {
  decisions?: string[];
  history?: HistoryEntry[];
}

/** One earner's Social Security wages, as the scenario records them. */
export interface SocialSecurityWages {
  /** `null` for the filer; `spouse` on a top-level joint return; or the
   *  `filing_split` spouse. */
  earner: null | "spouse" | "spouse_a" | "spouse_b";
  /** `null` when the scenario does not record it (never guessed). */
  social_security_wages: Money | null;
  recorded: boolean;
  path: string;
  trail?: FigureTrail;
  citation?: { text: string; url?: string }[];
}

/** One line of `income.wages_by_source`. */
export interface WageLine {
  /** Dotted: `wages.payroll`, `wages.spouse_b.unlinked`. */
  id: string;
  /** `null` for the return's own figures, else the `filing_split` spouse. */
  earner: "spouse_a" | "spouse_b" | null;
  /** `payroll`: filled by a pull. `unlinked`: entered by hand for an employer
   *  no pull reaches. */
  source: "payroll" | "unlinked";
  /** Named only when the wages were pulled and an entity links the provider. */
  employer: string | null;
  entity_id: string | null;
  wages: Money;
  federal_withholding: Money;
  wages_path: string;
  withholding_path: string;
  wages_trail?: FigureTrail;
  withholding_trail?: FigureTrail;
  citation?: { text: string; url?: string }[];
}

/** One rental worksheet in `income.rental`. */
export interface RentalLine {
  property: string;
  /** Schedule E lines as the engine names them (`rents`, `mortgage_interest`,
   *  `depreciation`, …). */
  lines: Record<string, Money>;
  expenses: Money;
  net: Money;
  depreciation?: {
    source?: string;
    computed_full_year?: Money | null;
    computed_allowed?: Money | null;
    accumulated?: Money | null;
  } | null;
}

/** One figure's trail as `tax estimate --json` → `provenance[path]` carries
 *  it (see docs/estimation.md "Figure provenance"). Discriminated on `kind`. */
export type FigureTrail =
  | ({ kind: "sourced" } & SourceEntry)
  | ({ kind: "sourced-stale"; live_value: string } & SourceEntry)
  | {
      kind: "pulled";
      /** The `pulled` key the stamp sits under (the path, or a covering prefix). */
      stamp?: string;
      provider?: string;
      as_of?: string;
      /** The worksheet line a per-line stamp named, else null. */
      line?: string | null;
      /** The pay date of the year before's last check a payroll figure was projected
       *  from; absent on every other. */
      projected_from?: string;
      /** A ledger entry for the same path the machine has since overwritten. */
      superseded?: SourceEntry | null;
    }
  | { kind: "none" };

/** An alternative a decision turned down, and why. */
export interface Rejected {
  option: string;
  because: string;
}

/** One version of a decision — the unit `tax note decide` versions. */
export interface DecisionBody {
  decided_on: string;
  topic: string;
  chosen: string;
  rejected?: Rejected[];
  premises?: string[];
  revisit_when?: string[];
  /** Figure paths this decision governs. */
  figures?: string[];
  /** Free-form references — data-root paths, CLI reads, citations. */
  sources?: string[];
  session?: string;
}

/** A decisions-ledger entry: the live version flattened beside its id, plus
 *  every superseded version (`history`, oldest first). */
export interface Decision extends DecisionBody {
  id: string;
  history?: DecisionBody[];
}

/** `tax decisions list` (schema tax-decisions/v1). */
export interface DecisionsList {
  schema: string;
  year: number;
  scenario_path?: string;
  count: number;
  decisions: {
    decision: Decision;
    /** The `revisit_when` triggers joined for the table ("" when none). */
    revisit_triggers: string;
    version_count: number;
  }[];
  /** Entries that did not parse (`decisions[i]: <why>`), named so a short
   *  list is never mistaken for a short ledger. */
  unreadable?: string[];
}

/** `tax decisions show <id>` (schema tax-decision/v1). */
export interface DecisionShow {
  schema: string;
  year: number;
  scenario_path?: string;
  decision: Decision;
  /** Linked figure paths the scenario has no figure at (yet). */
  dangling_figures?: string[];
}

/** One `tax doctor` check row. */
export interface DoctorCheck {
  check: string;
  /** ok | warn | fail */
  status: string;
  detail: string;
}

/** `tax doctor` (schema tax-doctor/v1). `figure_trail` / `decision_links`
 *  are null when there is no scenario to check. A failed check exits 1 with
 *  this DTO still on stdout, so read it whenever `checks` is present. */
export interface Doctor {
  schema: string;
  ok: boolean;
  checks: DoctorCheck[];
  figure_trail?: {
    year: number;
    scenario_path?: string;
    figures: number;
    untrailed: { path: string; value: string; reason: string; fix: string }[];
  } | null;
  decision_links?: {
    year: number;
    decisions: number;
    unreadable: string[];
    dangling: { decision: string; figure: string; reason: string; fix: string }[];
  } | null;
  /** The `feed-warnings` check: every stored capture a provider CLI warned
   *  may be incomplete. Null only when the check was not asked for; a store
   *  that does not open or read is a block with no captures, nothing read,
   *  nothing unreadable and the failure in `error`. */
  feed_warnings?: DoctorFeedWarnings | null;
  /** One entry per provider CLI a non-closed entity links; null when the
   *  check did not run or no entity links a CLI. */
  provider_clis?: ProviderCliHealth[] | null;
}

/** `tax doctor`'s `feed_warnings` block. */
export interface DoctorFeedWarnings {
  captures: WarnedCapture[];
  /** How many captures of each kind were read (positions: the latest per provider). */
  read: { trades: number; positions: number; income: number };
  /** Each capture that is listed but does not read back, as its
   *  store-relative path: a trades or income file, or a provider's latest
   *  positions file. */
  unreadable: string[];
  /** Why the stores did not open, list or read at all; null when they read.
   *  With an error the block has no captures, nothing read and nothing
   *  unreadable. */
  error: string | null;
}

/** A stored capture that still carries a feed warning. */
export interface WarnedCapture {
  provider: string;
  /** trades | positions | income — the `tax pull --only` section. */
  kind: string;
  /** The tax year of a trades or income capture; null for positions. */
  year: number | null;
  as_of: string | null;
  /** Store-relative path. */
  path: string;
  warnings: CarriedWarning[];
  /** The `tax pull` that reads it again; null when no pull source reads the provider any more. */
  command: string | null;
}

/** One warning a stored capture carries. */
export interface CarriedWarning {
  /** The warned feed (`transactions`, `positions`, …); null when only a trades month record names it. */
  feed: string | null;
  code: string;
  message: string;
  /** The months (`YYYY-MM`) of a trades capture it reaches; empty when it is about the whole capture. */
  months: string[];
}

/** `tax doctor`'s per-CLI health entry. */
export interface ProviderCliHealth {
  cli: string;
  /** Ids of the entities linking it. */
  entities: string[];
  installed: boolean;
  version: string | null;
  /** current | available | unknown | not-checked */
  update: string;
  latest: string | null;
  /** ok | warn */
  status: string;
  /** What to run next (`<cli> self-update`, `tax fetch --install`); "" when nothing. */
  command: string;
  /** Why the update check is unknown; "" otherwise. */
  note: string;
}

/** The "Record a decision" form — field for field the `tax note decide`
 *  flags, lists already split one entry per item. */
export interface DecisionDraft {
  /** An existing id revises that decision; absent → derived by the CLI. */
  id?: string;
  topic: string;
  chose: string;
  rejected: Rejected[];
  premises: string[];
  revisit_when: string[];
  figures: string[];
  sources: string[];
}

/** `tax note decide --json` (schema tax-note-decide/v1). `changed: false`
 *  means the same decision was already recorded — nothing was written. */
export interface NoteDecideResult {
  schema: string;
  year: number;
  id: string;
  changed: boolean;
  created: boolean;
  decision: Decision;
  /** Linked figure paths the scenario holds no figure at yet. */
  dangling_figures: string[];
  note?: string | null;
}

/** One rule a business's figures follow (`business[].rules`), explained by
 *  the engine that applied it, in catalog order. */
export interface BusinessRule {
  /** Dotted, from the engine's catalog: `schedule_c`, `sec195.startup`. */
  id: string;
  topic?: string;
  title: string;
  /** What the rule is and why the figure is what it is, in plain words. */
  explanation: string;
  citation: { text: string; url?: string }[];
  /** The figure the rule produced, when it produced one. */
  amount?: Money | null;
  /** The scenario paths behind it (`businesses.0.costs.3.amount`), for their
   *  figure trails. */
  figures?: string[];
}

/** The § 195 start-up pool of one business. */
export interface StartupCosts {
  pool: Money;
  began_month: string | null;
  first_year_allowed?: Money;
  first_year_deduction: Money;
  amortizable?: Money;
  months_this_year?: number;
  amortization: Money;
  deduction: Money;
  /** Not yet deducted: to the year it begins, or the rest of the 180 months. */
  carried_forward: Money;
  rule?: string;
}

/** One equipment item of a business (Form 4562). */
export interface BusinessAsset {
  item: string;
  description?: string;
  business_cost: Money;
  placed_in_service: string | null;
  section_179_allowed?: Money;
  bonus?: Money;
  depreciation?: Money;
  /** This year's deduction: § 179, bonus and MACRS together. */
  deduction: Money;
  rules?: string[];
}

/** One person's Schedule SE. */
export interface ScheduleSEPerson {
  /** `taxpayer` or `spouse`. */
  owner: string;
  net_profit: Money;
  /** 92.35% of the net profit (line 4a). */
  net_earnings: Money;
  self_employment_income: Money;
  /** W-2 boxes 3 and 7, which use up the wage base first. */
  social_security_wages: Money;
  /** True when the scenario does not record them and $0 was assumed. */
  social_security_wages_assumed?: boolean;
  wage_base_left: Money;
  social_security_tax: Money;
  medicare_tax: Money;
  tax: Money;
  deduction: Money;
}

export interface ScheduleSE {
  people: ScheduleSEPerson[];
  tax: Money;
  deduction: Money;
  /** Form 8959 Part II: the 0.9% on self-employment income over what the
   *  wages left of the threshold. */
  additional_medicare?: {
    self_employment_income: Money;
    threshold_left: Money;
    over_threshold: Money;
    tax: Money;
  } | null;
}

/** The § 199A worksheet. */
export interface QbiWorksheet {
  taxable_income: Money;
  threshold: Money;
  phase_in_range?: Money;
  over_threshold: Money;
  net_capital_gain?: Money;
  businesses: {
    index: number;
    sstb: boolean;
    qbi: Money;
    component: Money;
    deduction: Money;
    wage_limit?: Money | null;
  }[];
  combined: Money;
  /** 20% of taxable income less net capital gain. */
  income_cap: Money;
  minimum_applied?: boolean;
  deduction: Money;
  loss_carryforward: Money;
}

/** One business on Schedule C (`business[]`). */
export interface ScheduleCBusiness {
  /** The scenario's id, or the business's position when it has none. */
  id: string;
  name: string;
  entity?: string;
  owner?: string;
  begin_date: string | null;
  status: "begun" | "not_begun";
  gross_receipts?: Money;
  gross_income?: Money;
  /** Schedule C Part II, by line number (`13`, `24b`, `27a`). */
  lines?: { line: string; amount: Money }[];
  expenses?: Money;
  /** Schedule C line 31. */
  net_profit?: Money;
  startup?: StartupCosts | null;
  assets?: BusinessAsset[];
  /** This business's share of the Schedule SE tax. */
  se_tax?: Money;
  /** The half of `se_tax` deducted from income. */
  se_tax_deduction?: Money;
  /** The § 199A deduction this business's income earns. */
  qbi_deduction?: Money;
  rules?: BusinessRule[];
}
