import { describe, expect, test } from "vitest";
import { DEMO_AS_OF, DEMO_ENTITIES_MD5, demoFiles, demoMeta } from "../src/demo";
import { driveLink, groupDocs, parseStamp, readIndex, staleReason, type DocEntry } from "../src/docs/index";

// Invented values throughout.
const MD5 = "0a1b2c3d4e5f60718293a4b5c6d7e8f9";
const AT = Date.UTC(2026, 0, 1, 12, 0, 0);
const made = (over: Record<string, unknown> = {}) => ({
  schema: "tax-docs-index/v1",
  generated_at: "2026-01-01T00:00:00Z",
  stale_after: "2026-01-08T00:00:00Z",
  attribution: { entities_md5: MD5, error: null },
  documents: [],
  ...over,
});

describe("staleReason, taxc's rule", () => {
  test("current: attributed with today's entities and before stale_after", () => {
    expect(staleReason(made(), AT, MD5)).toBeNull();
  });

  test("unattributed: no attribution object", () => {
    expect(staleReason(made({ attribution: undefined }), AT, MD5)).toBe("unattributed");
    expect(staleReason(made({ attribution: null }), AT, MD5)).toBe("unattributed");
    expect(staleReason(made({ attribution: [] }), AT, MD5)).toBe("unattributed");
  });

  test("attribution_failed: an error recorded, before any md5 compare", () => {
    expect(staleReason(made({ attribution: { entities_md5: MD5, error: "torn" } }), AT, MD5)).toBe("attribution_failed");
  });

  test("entities_changed: md5 differs, and null against present counts both ways", () => {
    expect(staleReason(made(), AT, "bb")).toBe("entities_changed");
    expect(staleReason(made(), AT, null)).toBe("entities_changed");
    expect(staleReason(made({ attribution: { entities_md5: null, error: null } }), AT, MD5)).toBe("entities_changed");
    expect(staleReason(made({ attribution: { entities_md5: null, error: null } }), AT, null)).toBeNull();
    // A missing error is no error, as in taxc.
    expect(staleReason(made({ attribution: { entities_md5: MD5 } }), AT, MD5)).toBeNull();
  });

  test("entities_changed comes before expired", () => {
    expect(staleReason(made({ stale_after: "2025-01-01T00:00:00Z" }), AT, "bb")).toBe("entities_changed");
  });

  test("expired: past stale_after by a whole second, or no stale_after that reads", () => {
    const after = Date.UTC(2026, 0, 8, 0, 0, 0);
    expect(staleReason(made(), after, MD5)).toBeNull();
    expect(staleReason(made(), after + 999, MD5)).toBeNull();
    expect(staleReason(made(), after + 1000, MD5)).toBe("expired");
    for (const bad of [undefined, 7, "2026-01-08", "2026-01-08T00:00:00.000Z", "2026-02-30T00:00:00Z", "2026-01-08T24:00:00Z"]) {
      expect(staleReason(made({ stale_after: bad }), AT, MD5), String(bad)).toBe("expired");
    }
  });
});

describe("parseStamp", () => {
  test("reads only YYYY-MM-DDTHH:MM:SSZ, leap days included", () => {
    expect(parseStamp("2028-02-29T23:59:59Z")).toBe(Date.UTC(2028, 1, 29, 23, 59, 59));
    expect(parseStamp("2027-02-29T00:00:00Z")).toBeNull();
    expect(parseStamp("2100-02-29T00:00:00Z")).toBeNull();
    expect(parseStamp("2000-02-29T00:00:00Z")).not.toBeNull();
    expect(parseStamp("2026-13-01T00:00:00Z")).toBeNull();
    expect(parseStamp("2026-01-01T00:60:00Z")).toBeNull();
    expect(parseStamp(" 2026-01-01T00:00:00Z")).toBeNull();
  });
});

describe("readIndex", () => {
  test("none, unreadable, or the documents it holds", () => {
    expect(readIndex({})).toEqual({ kind: "none" });
    expect(readIndex({ "docs-index.json": "{" }).kind).toBe("unreadable");
    expect(readIndex({ "docs-index.json": JSON.stringify({ schema: "other/v1" }) }).kind).toBe("unreadable");
    const r = readIndex({ "docs-index.json": JSON.stringify(made({ documents: [{ id: "abcDEF_-1", path: "2026/a.pdf", year: 2026, place: "year" }] })) });
    expect(r.kind === "ok" && r.index.documents).toEqual([
      { id: "abcDEF_-1", name: "a.pdf", path: "2026/a.pdf", year: 2026, place: "year", kind: "file", link: driveLink("abcDEF_-1"), entities: [], forms: [] },
    ]);
  });

  test("a document's link is made from its id; an id that is not Drive's drops the entry", () => {
    const r = readIndex({
      "docs-index.json": JSON.stringify(
        made({
          documents: [
            { id: "goodId", path: "inbox/x.pdf", place: "inbox", link: "https://evil.example/" },
            { id: "bad id?x", path: "inbox/y.pdf", place: "inbox" },
            { id: "noPath" },
          ],
        }),
      ),
    });
    expect(r.kind === "ok" && r.index.documents.map((d) => [d.id, d.link])).toEqual([["goodId", "https://drive.google.com/open?id=goodId"]]);
  });

  test("a year place without a year reads as other", () => {
    const r = readIndex({ "docs-index.json": JSON.stringify(made({ documents: [{ id: "a", path: "x/a.pdf", place: "year", year: null }] })) });
    expect(r.kind === "ok" && r.index.documents[0]?.place).toBe("other");
  });
});

describe("groupDocs", () => {
  const doc = (path: string, place: DocEntry["place"], year: number | null): DocEntry => ({
    id: path.replace(/\W/g, ""),
    name: path,
    path,
    year,
    place,
    kind: "file",
    link: "",
    entities: [],
    forms: [],
  });
  test("years newest first, then the inbox, then the rest; each by path", () => {
    const g = groupDocs([doc("misc/z", "other", null), doc("inbox/b", "inbox", null), doc("2025/b", "year", 2025), doc("2026/b", "year", 2026), doc("2026/a", "year", 2026)]);
    expect(g.map((x) => [x.title, x.docs.map((d) => d.path)])).toEqual([
      ["2026", ["2026/a", "2026/b"]],
      ["2025", ["2025/b"]],
      ["Inbox", ["inbox/b"]],
      ["Other", ["misc/z"]],
    ]);
  });
});

describe("the demo's index", () => {
  test("is current as of the demo's day, attributed with the demo's entities.json", () => {
    expect(demoMeta["entities.json"]?.md5Checksum).toBe(DEMO_ENTITIES_MD5);
    const r = readIndex(demoFiles);
    if (r.kind !== "ok") throw new Error(r.kind);
    expect(staleReason(r.index.raw, Date.parse(`${DEMO_AS_OF}T12:00:00Z`), DEMO_ENTITIES_MD5)).toBeNull();
    expect(r.index.documents.length).toBeGreaterThan(3);
  });

  test("claims only the demo's entities, under invented names", () => {
    const r = readIndex(demoFiles);
    if (r.kind !== "ok") throw new Error(r.kind);
    const ids = new Set(JSON.parse(demoFiles["entities.json"] as string).entities.map((e: { id: string }) => e.id));
    for (const d of r.index.documents) {
      for (const e of d.entities) expect(ids.has(e)).toBe(true);
      expect(d.id).toMatch(/^demo/);
    }
  });
});
