// The docs index (`docs-index.json`, `tax-docs-index/v1`) that taxc writes in
// the data root: each document of the Tax Docs tree with its Drive link and
// the entities that claim it. The portal lists the documents and opens each
// in Drive; it never reads a document's bytes (decision D1).
//
// The rule for when the index is out of date is taxc's (`stale_reason` in
// tax-collector's src/docs.rs), with the same reasons in the same order.

export const DOCS_INDEX_FILE = "docs-index.json";
export const DOCS_INDEX_SCHEMA = "tax-docs-index/v1";

export type Place = "year" | "inbox" | "other";

export interface DocEntry {
  id: string;
  name: string;
  path: string;
  year: number | null;
  place: Place;
  kind: string;
  link: string;
  /** Ids of the entities that claim it. */
  entities: string[];
  /** The forms its filename carries for them. */
  forms: string[];
  size?: number;
  modified?: string;
}

export interface DocsIndex {
  generated_at: string | null;
  stale_after: string | null;
  documents: DocEntry[];
  /** The whole document, for the staleness rule. */
  raw: Record<string, unknown>;
}

export type StaleReason = "unattributed" | "attribution_failed" | "entities_changed" | "expired";

export type ReadIndex =
  | { kind: "none" }
  | { kind: "unreadable"; problem: string }
  | { kind: "ok"; index: DocsIndex };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** The Drive page that opens an item. Only an id of Drive's own characters makes one. */
export const driveLink = (id: string) => `https://drive.google.com/open?id=${id}`;
const DRIVE_ID = /^[A-Za-z0-9_-]+$/;

function entry(v: unknown): DocEntry | null {
  if (!isObject(v)) return null;
  const id = str(v.id);
  const path = str(v.path);
  if (!id || !DRIVE_ID.test(id) || !path) return null;
  const place = v.place === "year" || v.place === "inbox" ? v.place : "other";
  const year = typeof v.year === "number" && Number.isInteger(v.year) ? v.year : null;
  const out: DocEntry = {
    id,
    name: str(v.name) ?? path.split("/").pop() ?? path,
    path,
    year: place === "year" ? year : null,
    place: place === "year" && year === null ? "other" : place,
    kind: str(v.kind) ?? "file",
    // The link is made from the id, never taken from the file: an index
    // cannot send a tap anywhere but Drive.
    link: driveLink(id),
    entities: strings(v.entities),
    forms: strings(v.forms),
  };
  if (typeof v.size === "number" && Number.isFinite(v.size)) out.size = v.size;
  const modified = str(v.modified);
  if (modified) out.modified = modified;
  return out;
}

/** The index in the data root's files, if there is one and it reads. */
export function readIndex(files: Record<string, string>): ReadIndex {
  const text = files[DOCS_INDEX_FILE];
  if (text === undefined) return { kind: "none" };
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch {
    return { kind: "unreadable", problem: `${DOCS_INDEX_FILE} is not JSON` };
  }
  if (!isObject(doc)) return { kind: "unreadable", problem: `${DOCS_INDEX_FILE} is not a JSON object` };
  if (doc.schema !== DOCS_INDEX_SCHEMA) {
    return { kind: "unreadable", problem: `${DOCS_INDEX_FILE} is ${JSON.stringify(doc.schema)}, not "${DOCS_INDEX_SCHEMA}"` };
  }
  const documents = (Array.isArray(doc.documents) ? doc.documents : []).map(entry).filter((d): d is DocEntry => d !== null);
  return {
    kind: "ok",
    index: { generated_at: str(doc.generated_at), stale_after: str(doc.stale_after), documents, raw: doc },
  };
}

/**
 * `YYYY-MM-DDTHH:MM:SSZ` as milliseconds since the epoch, the only form taxc
 * writes. Anything else, a field out of range included, is null.
 */
export function parseStamp(text: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/.exec(text);
  if (!m) return null;
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number) as [number, number, number, number, number, number];
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1];
  if (days === undefined || d === 0 || d > days || h > 23 || mi > 59 || s > 59) return null;
  return Date.UTC(y, mo - 1, d, h, mi, s);
}

/**
 * Why the index is out of date at `now` (ms), if it is. `entitiesMd5` is
 * Drive's md5 of the data root's `entities.json` now, null when there is
 * none. The same reasons, in the same order, as taxc's `stale_reason`.
 */
export function staleReason(index: Record<string, unknown>, now: number, entitiesMd5: string | null): StaleReason | null {
  const attribution = index.attribution;
  if (!isObject(attribution)) return "unattributed";
  if (attribution.error !== undefined && attribution.error !== null) return "attribution_failed";
  if (str(attribution.entities_md5) !== entitiesMd5) return "entities_changed";
  const after = str(index.stale_after);
  const at = after === null ? null : parseStamp(after);
  // taxc compares whole seconds: past means a second or more after.
  return at === null || Math.floor(now / 1000) * 1000 > at ? "expired" : null;
}

/** What each reason means to the person reading, in a sentence. */
export const STALE_WORDS: Record<StaleReason, string> = {
  unattributed: "It was made before taxc recorded which sources it matched documents to.",
  attribution_failed: "The sources list (entities.json) did not read when it was made, so documents are not matched to sources.",
  entities_changed: "The sources list (entities.json) changed after it was made, so who claims each document may be out of date.",
  expired: "It is past the date taxc gave it, so documents added to Tax Docs since may be missing.",
};

export interface DocGroup {
  key: string;
  title: string;
  docs: DocEntry[];
}

/** Years newest first, then the inbox, then everything else; each by path. */
export function groupDocs(docs: DocEntry[]): DocGroup[] {
  const byKey = new Map<string, DocGroup>();
  for (const d of docs) {
    const key = d.place === "year" ? `year:${d.year}` : d.place;
    const title = d.place === "year" ? String(d.year) : d.place === "inbox" ? "Inbox" : "Other";
    let g = byKey.get(key);
    if (!g) byKey.set(key, (g = { key, title, docs: [] }));
    g.docs.push(d);
  }
  const rank = (g: DocGroup) => (g.key.startsWith("year:") ? -Number(g.title) : g.key === "inbox" ? 1e6 : 2e6);
  const groups = [...byKey.values()].sort((a, b) => rank(a) - rank(b));
  for (const g of groups) g.docs.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return groups;
}
