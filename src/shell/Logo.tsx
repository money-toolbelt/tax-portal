// The app's mark: a rounded square in the ink colour with a rising line in
// the page colour, so it inverts with the theme. public/icons/ holds the
// same drawing for the installed app (tools/icons.ts makes them).

import { MARK_PATH } from "./mark";

export function Logo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <rect width="48" height="48" rx="12" fill="currentColor" />
      <path d={MARK_PATH} fill="none" stroke="var(--bg)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
