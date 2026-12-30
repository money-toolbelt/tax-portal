// The app's mark: a rounded square in the ink colour with a balance scale in
// the page colour, so it inverts with the theme. public/icons/ holds the
// same drawing for the installed app (tools/icons.ts makes them).

import { MARK_PATH, MARK_PIVOT, MARK_STROKE } from "./mark";

export function Logo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <rect width="48" height="48" rx="12" fill="currentColor" />
      <path
        d={MARK_PATH}
        fill="none"
        stroke="var(--bg)"
        strokeWidth={MARK_STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={MARK_PIVOT.cx} cy={MARK_PIVOT.cy} r={MARK_PIVOT.r} fill="var(--bg)" />
    </svg>
  );
}
