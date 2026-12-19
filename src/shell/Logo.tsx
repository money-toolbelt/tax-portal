// The app's mark, in the household suite's family: a forest tile with a
// cream tax form on it, its folded corner in terracotta. public/icons/ holds
// the same drawing as the installed app's icons (tools/icons.ts makes them).

export function Logo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <rect width="48" height="48" rx="12" fill="#1b4332" />
      <path d="M16 10h12.5l7.5 7.5V36a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2V12a2 2 0 0 1 2-2z" fill="#faf9f5" />
      <path d="M28.5 10v5.5a2 2 0 0 0 2 2H36z" fill="#c86d51" />
      <rect x="18" y="23" width="13" height="2.6" rx="1.3" fill="#2d6a4f" />
      <rect x="18" y="29" width="8.5" height="2.6" rx="1.3" fill="#2d6a4f" />
    </svg>
  );
}
