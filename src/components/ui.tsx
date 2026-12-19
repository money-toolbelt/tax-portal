import { useEffect, useRef, type ReactNode } from "react";

// Whether the person has tapped or typed yet. Before that, nothing they used
// can have been removed, and a state card taking focus on page load would
// only move the screen reader's start.
let interacted = false;
if (typeof document !== "undefined") {
  for (const type of ["pointerdown", "keydown"]) document.addEventListener(type, () => (interacted = true), { capture: true });
}

export type StateTone = "plain" | "attention" | "error";

/**
 * A screen with nothing to show yet, or something in the way: an icon, one
 * sentence saying what it means, and what to do about it. When the control
 * that led here was removed (a "Try again" or "Sign out" button), focus would
 * fall to the page itself; the card takes it instead, so a keyboard or
 * screen-reader user keeps their place.
 */
export function State({
  icon,
  title,
  children,
  action,
  tone = "plain",
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  tone?: StateTone;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const now = document.activeElement;
    if (interacted && (!now || now === document.body)) ref.current?.focus();
  }, [title]);
  return (
    <div className={`card state state-${tone}`} role="status" tabIndex={-1} ref={ref}>
      <span className="state-icon" aria-hidden="true">
        {icon}
      </span>
      <p className="state-title">{title}</p>
      {children}
      {action && <div className="state-action">{action}</div>}
    </div>
  );
}

/** The shape of a screen while its data arrives, with words for screen readers. */
export function Skeleton({ label }: { label: string }) {
  return (
    <div className="card" role="status" aria-label={label}>
      <p className="muted small">{label}</p>
      <div className="skeleton" aria-hidden="true">
        <div className="skeleton-line big" />
        <div className="skeleton-line w80" />
        <div className="skeleton-line w60" />
        <div className="skeleton-line" />
        <div className="skeleton-line w80" />
      </div>
    </div>
  );
}

export const bytes = (n: number | null) =>
  n === null ? "" : n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;

/** How long ago an ISO time was, in words: "today", "3 days ago", "2 months ago". */
export function ago(iso: string, now: number = Date.now()): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const days = Math.floor((now - t) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  if (days < 730) return `${Math.floor(days / 30)} months ago`;
  return `${Math.floor(days / 365)} years ago`;
}

/** Days since an ISO time, or null when it has none. */
export function ageDays(iso: string | null, now: number = Date.now()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? Math.floor((now - t) / 86_400_000) : null;
}
