// The demo household: an invented data root bundled with the site (demo/), so
// the public page shows something without anyone signing in. Same shape as a
// Drive read: data-root-relative path to file text.

import type { FileMeta } from "./drive/root";

const raw = import.meta.glob<string>("/demo/**/*.json", { query: "?raw", import: "default", eager: true });

export const DEMO_LABEL = "Demo household (invented)";

/** The day the demo is computed as of, so its figures and the installment
 *  due next stay the same from one visit to the next. Its trades capture is
 *  dated the same day. */
export const DEMO_AS_OF = "2026-12-14";

export const demoFiles: Record<string, string> = Object.fromEntries(
  Object.entries(raw)
    .map(([path, text]) => [path.replace(/^\/demo\//, ""), text] as const)
    .sort(([a], [b]) => (a < b ? -1 : 1)),
);

// When each demo file was last "updated", in days before the page opened:
// invented, so the Sources screen shows how freshness reads.
const DEMO_AGE_DAYS: Record<string, number> = {
  "entities.json": 12,
  "estimates/2026-scenario.json": 2,
  "trades/2025/schw.json": 300,
  "trades/2026/schw.json": 1,
};
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

/** The md5 Drive would give the demo's entities.json; the demo's docs index
 *  was attributed with it, so the index reads as current. Invented. */
export const DEMO_ENTITIES_MD5 = "0123456789abcdef0123456789abcdef";

export const demoMeta: Record<string, FileMeta> = Object.fromEntries(
  Object.entries(demoFiles).map(([path, text]) => [
    path,
    {
      id: `demo:${path}`,
      md5Checksum: path === "entities.json" ? DEMO_ENTITIES_MD5 : null,
      size: new TextEncoder().encode(text).length,
      modifiedTime: path in DEMO_AGE_DAYS ? daysAgo(DEMO_AGE_DAYS[path] as number) : null,
      mimeType: "application/json",
    },
  ]),
);
