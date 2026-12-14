// Small shared presentational primitives, ported from the predecessor's
// frontend (src/components/ui.tsx) for the views ported from it.

import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";

export type Tone = "ok" | "warn" | "bad" | "muted" | "accent";

/** Map a CLI status string to a semantic tone for pills/tiles. */
export function statusTone(status: string): Tone {
  switch (status) {
    case "ready":
    case "received":
    case "confirmed":
    case "on-track":
    case "active":
      return "ok";
    case "needs-login":
    case "needs-profile":
    case "other-login":
    case "waits-for-login":
    case "other-year":
    case "review":
    case "winding-down":
    case "upcoming":
      return "warn";
    case "overdue":
    case "provider-down":
    case "info-error":
    case "no-answer":
      return "bad";
    default:
      // not-installed, no-fetch-capability, pending, unattributed, unmapped,
      // closed…
      return "muted";
  }
}

export function StatusPill({ status }: { status: string }) {
  return (
    <span className={`pill pill-${statusTone(status)}`}>{status}</span>
  );
}

export function StatTile({
  label,
  value,
  tone = "muted",
  hint,
  tip,
}: {
  label: string;
  value: ReactNode;
  tone?: Tone;
  hint?: string;
  /** An InfoTip beside the label (a figure's trail); nothing when absent. */
  tip?: ReactNode;
}) {
  return (
    <div className={`tile tile-${tone}`}>
      <div className="tile-value">{value}</div>
      <div className="tile-label">
        {label}
        {tip}
      </div>
      {hint && <div className="tile-hint">{hint}</div>}
    </div>
  );
}

export function Section({
  title,
  subtitle,
  right,
  children,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h2 className="section-title">{title}</h2>
          {subtitle && <p className="section-sub">{subtitle}</p>}
        </div>
        {right && <div className="section-right">{right}</div>}
      </div>
      {children}
    </section>
  );
}

export function EmptyState({
  message,
  command,
}: {
  message: string;
  command?: string;
}) {
  return (
    <div className="empty">
      <p className="empty-msg">{message}</p>
      {command && <code className="empty-cmd">{command}</code>}
    </div>
  );
}

/** Shimmering placeholder rows shown while a view's data loads — the view
 *  swaps in instantly with its shape sketched, instead of a bare spinner.
 *  (The old freeze-then-pop came from sync Tauri commands blocking the main
 *  thread; with commands async, this is what loading actually looks like.) */
export function Skeleton({ rows = 4, label = "Loading" }: { rows?: number; label?: string }) {
  return (
    <div className="skeleton" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton-row" style={{ width: `${100 - (i % 3) * 12}%` }} />
      ))}
    </div>
  );
}

/** Whole-dollar USD for dashboard figures (cents-exact variants stay local
 *  to the views that need them). One home — the panels were growing twins. */
export const USD = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

/** The same with its sign, for a change: `+$500`, `-$500`, `$0`. */
export const SIGNED_USD = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
  signDisplay: "exceptZero",
});

/** A family Money node's numeric value, or null when absent/unparseable. */
export function num(m?: { amount?: string } | null): number | null {
  if (!m || typeof m.amount !== "string") return null;
  const n = Number.parseFloat(m.amount);
  return Number.isFinite(n) ? n : null;
}

/** A family Money node as whole-dollar USD, "—" when absent. */
export function usd(m?: { amount?: string } | null): string {
  const n = num(m);
  return n === null ? "—" : USD.format(n);
}

/** Progressive disclosure — the repo's tooltip convention (docs/gui.md
 *  "UI conventions"): explanatory detail (engine notes, method prose, release
 *  conditions) lives BEHIND a small "i" affordance, never as always-visible
 *  text under a table — once read, an inline explainer is unclosable noise.
 *  Engine prose inside is still rendered verbatim — this changes where it
 *  appears, never what it says.
 *
 *  Visibility is ONE React state (`open` = hover ∨ focus ∨ pinned, minus an
 *  Escape dismissal) — never CSS-only reveal — so `aria-expanded` is truthful
 *  on every path (WCAG 4.1.2). One ARIA vocabulary: the DISCLOSURE pattern
 *  (`aria-expanded` + `aria-controls`; click-to-pin makes this interactive,
 *  which the passive `tooltip` role would misdescribe), plus
 *  `aria-describedby` while open so the content reaches focus-mode screen
 *  readers. Escape dismisses from ANY reveal path — including hover with
 *  focus elsewhere, via a document listener active only while open — without
 *  moving focus (WCAG 1.4.13); the hit target is 24×24 (WCAG 2.5.8). Place
 *  it as a SIBLING of a heading (`.subhead-row`), never inside one — a
 *  nested tip pollutes the heading's accessible name. */
export function InfoTip({
  children,
  label = "More detail",
  wide = false,
  autoOpen = false,
}: {
  children: ReactNode;
  label?: string;
  /** A wider popover for structured bodies (a figure's trail). */
  wide?: boolean;
  /** Mount pinned open with the affordance focused — the "jump to this
   *  figure" landing, so the trail the user asked for is showing and the
   *  usual paths (blur, Escape, click) dismiss it. */
  autoOpen?: boolean;
}) {
  const id = useId();
  const btnRef = useRef<HTMLButtonElement>(null);
  const [pinned, setPinned] = useState(autoOpen);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const open = !dismissed && (pinned || hover || focus);
  useEffect(() => {
    if (autoOpen) btnRef.current?.focus({ preventScroll: true });
  }, [autoOpen]);
  // Escape must dismiss even when the reveal is hover-only and focus sits
  // elsewhere (WCAG 1.4.13), so the listener is document-level — attached
  // only while open, so an idle tip costs nothing.
  useEffect(() => {
    if (!open) return;
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPinned(false);
        setDismissed(true);
      }
    };
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  }, [open]);
  return (
    <span
      className="infotip"
      onMouseEnter={() => {
        setHover(true);
        setDismissed(false);
      }}
      onMouseLeave={() => setHover(false)}
    >
      <button
        ref={btnRef}
        type="button"
        className="infotip-btn"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        aria-describedby={open ? id : undefined}
        onClick={() => {
          setPinned((p) => !p);
          setDismissed(false);
        }}
        onFocus={() => {
          setFocus(true);
          setDismissed(false);
        }}
        onBlur={() => {
          setFocus(false);
          setPinned(false);
        }}
      >
        i
      </button>
      <span
        className={`infotip-pop${wide ? " infotip-pop-wide" : ""}${open ? " infotip-pop-open" : ""}`}
        id={id}
      >
        {children}
      </span>
    </span>
  );
}
