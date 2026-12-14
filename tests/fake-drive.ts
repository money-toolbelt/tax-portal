// A fake of Google Drive's REST API for tests, answering from recorded-shape
// fixtures in tests/fixtures/drive/ (invented data):
//
// - the data-root query   -> find-root.json (or the file named by `root`)
// - '<id>' in parents     -> list-<id>.json, or list-<id>@<pageToken>.json
// - files/<id>?alt=media  -> media/<id>.json
// - about                 -> about.json
//
// `status` makes a request matching a substring answer with an error fixture.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Fetch } from "../src/drive/http";

const DIR = join(import.meta.dirname, "fixtures", "drive");
export const fixture = (name: string) => readFileSync(join(DIR, name), "utf8");

export interface FakeDrive {
  fetch: Fetch;
  requests: { url: URL; init: RequestInit }[];
  /** The most requests that were in flight at once. */
  peak: () => number;
}

export function fakeDrive(
  opts: { root?: string; lists?: Record<string, string>; status?: { match: string; code: number }[] } = {},
): FakeDrive {
  const requests: FakeDrive["requests"] = [];
  let open = 0;
  let peak = 0;
  const answer = (body: string, status = 200) =>
    new Response(body, { status, headers: { "content-type": "application/json" } });
  const fetch: Fetch = async (raw, init) => {
    const url = new URL(raw);
    requests.push({ url, init });
    open++;
    peak = Math.max(peak, open);
    try {
      await new Promise((r) => setTimeout(r, 1));
      init.signal?.throwIfAborted();
      for (const s of opts.status ?? []) {
        if (decodeURIComponent(raw).includes(s.match)) return answer(fixture(`error-${s.code}.json`), s.code);
      }
      if (url.pathname === "/drive/v3/about") return answer(fixture("about.json"));
      const media = url.pathname.match(/^\/drive\/v3\/files\/([^/]+)$/);
      if (media && url.searchParams.get("alt") === "media") return answer(fixture(`media/${media[1]}.json`));
      const q = url.searchParams.get("q") ?? "";
      if (q.startsWith("properties has")) return answer(fixture(opts.root ?? "find-root.json"));
      const parent = q.match(/^'([^']+)' in parents/);
      if (parent) {
        const id = parent[1] as string;
        const page = url.searchParams.get("pageToken");
        return answer(fixture(opts.lists?.[id] ?? `list-${id}${page ? `@${page}` : ""}.json`));
      }
      throw new Error(`fake drive: no answer for ${raw}`);
    } finally {
      open--;
    }
  };
  return { fetch, requests, peak: () => peak };
}
