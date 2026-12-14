import { useEffect, useRef, type ReactNode } from "react";

export type Tone = "ok" | "warn" | "bad" | "muted" | "accent";

export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`pill pill-${tone}`}>{children}</span>;
}

export function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="section">
      <header className="section-head">
        <h2>{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

// Whether the person has clicked or typed yet. Before that, nothing they used
// can have been removed, and a notice taking focus on page load would only
// move the screen reader's start.
let interacted = false;
if (typeof document !== "undefined") {
  for (const type of ["pointerdown", "keydown"]) document.addEventListener(type, () => (interacted = true), { capture: true });
}

/**
 * A state with nothing to show yet: what it means, and what to do about it.
 * When the control that led here was removed (a "Try again" or "Sign out"
 * button), focus would fall to the page itself; the notice takes it instead,
 * so a keyboard or screen-reader user keeps their place.
 */
export function Notice({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const now = document.activeElement;
    if (interacted && (!now || now === document.body)) ref.current?.focus();
  }, [title]);
  return (
    <div className="notice" role="status" tabIndex={-1} ref={ref}>
      <p className="notice-title">{title}</p>
      {children}
      {action && <div className="notice-action">{action}</div>}
    </div>
  );
}

export const bytes = (n: number | null) =>
  n === null ? "" : n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;
