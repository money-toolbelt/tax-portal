// The demo household: an invented data root bundled with the site (demo/), so
// the public page shows something without anyone signing in. Same shape as a
// Drive read: data-root-relative path to file text.

import type { FileMeta } from "./drive/root";

const raw = import.meta.glob<string>("/demo/**/*.json", { query: "?raw", import: "default", eager: true });

export const DEMO_LABEL = "Demo household (invented)";

export const demoFiles: Record<string, string> = Object.fromEntries(
  Object.entries(raw)
    .map(([path, text]) => [path.replace(/^\/demo\//, ""), text] as const)
    .sort(([a], [b]) => (a < b ? -1 : 1)),
);

// When each demo file was last "updated", in days before the page opened:
// invented, so the Sources screen shows how freshness reads.
const DEMO_AGE_DAYS: Record<string, number> = { "entities.json": 12, "estimates/2026-scenario.json": 2 };
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

export const demoMeta: Record<string, FileMeta> = Object.fromEntries(
  Object.entries(demoFiles).map(([path, text]) => [
    path,
    {
      id: `demo:${path}`,
      md5Checksum: null,
      size: new TextEncoder().encode(text).length,
      modifiedTime: path in DEMO_AGE_DAYS ? daysAgo(DEMO_AGE_DAYS[path] as number) : null,
      mimeType: "application/json",
    },
  ]),
);
