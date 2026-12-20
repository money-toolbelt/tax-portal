// Small shared presentational primitives, ported from the predecessor's
// frontend (src/components/ui.tsx) for the views ported from it.

import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";

export type Tone = "ok" | "warn" | "bad" | "muted" | "accent";

/** One card of a screen: its heading, a line under it, and what sits beside it. */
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
    <section className="card">
      <div className="card-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="card-sub">{subtitle}</p>}
        </div>
        {right && <div className="card-aside">{right}</div>}
      </div>
      {children}
    </section>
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
 *  moving focus (WCAG 1.4.13); the hit target is 44×44. Place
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
  const popRef = useRef<HTMLSpanElement>(null);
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
        // This Escape is the tip's: the sheet around it stays open.
        e.preventDefault();
        // Focus inside the card goes back to its button before the card
        // hides, so it never falls to the page.
        if (popRef.current?.contains(document.activeElement)) btnRef.current?.focus();
        setPinned(false);
        setDismissed(true);
      }
    };
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  }, [open]);
  // Hover reveals the tip after a short grace period on leaving, so the
  // pointer can cross from the button to the card (WCAG 1.4.13). Focus
  // anywhere inside the tip, the card included, keeps it open, so a keyboard
  // user can move into a long trail and scroll it.
  const leaving = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(leaving.current), []);
  return (
    <span
      className="infotip"
      onMouseEnter={() => {
        clearTimeout(leaving.current);
        setHover(true);
        setDismissed(false);
      }}
      onMouseLeave={() => {
        leaving.current = setTimeout(() => setHover(false), 300);
      }}
      onFocus={(e) => {
        setFocus(true);
        // A move within the tip (the card back to its button) keeps it as it is.
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDismissed(false);
      }}
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setFocus(false);
        setPinned(false);
      }}
    >
      <button
        ref={btnRef}
        type="button"
        className="infotip-btn"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        aria-describedby={open ? `${id}-text` : undefined}
        onClick={() => {
          setPinned((p) => !p);
          setDismissed(false);
        }}
      >
        <span aria-hidden="true">i</span>
      </button>
      <span
        className={`infotip-pop${wide ? " infotip-pop-wide" : ""}${open ? " infotip-pop-open" : ""}`}
        id={id}
        ref={popRef}
        role="group"
        aria-label={label}
        tabIndex={open ? 0 : undefined}
      >
        {/* The description points here, not at the labelled card: a
            referenced element's aria-label would replace its text. */}
        <span id={`${id}-text`}>{children}</span>
      </span>
    </span>
  );
}
