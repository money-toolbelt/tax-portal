// Read the data root: the Drive folder the collector (taxc) creates. The
// contract is docs/data-root.md.

import { API, DriveError, driveGet, driveJson, type Call, type Fetch } from "./http";
import { mapLimit } from "./limit";

export const FOLDER = "application/vnd.google-apps.folder";
/** The `properties` pair that marks the data root (docs/data-root.md). */
export const ROOT_MARK = { key: "taxWorkspace", value: "root" } as const;
export const ROOT_QUERY = `properties has { key='${ROOT_MARK.key}' and value='${ROOT_MARK.value}' } and mimeType='${FOLDER}' and trashed=false`;

/** Requests in flight at once, listing or reading. */
export const CONCURRENCY = 6;

/** This account's Drive holds no data root the app can see. */
export class NoDataRoot extends Error {
  constructor() {
    super("No tax data yet: this Google account's Drive holds no data root. Run taxc on your Mac to create one.");
    this.name = "NoDataRoot";
  }
}

export interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  md5Checksum?: string;
  size?: string;
  modifiedTime?: string;
}

interface ListPage {
  files?: DriveItem[];
  nextPageToken?: string;
}

/** One file of the data root, as Drive described it when it was read. */
export interface FileMeta {
  id: string;
  md5Checksum: string | null;
  size: number | null;
  modifiedTime: string | null;
  mimeType: string;
}

export interface DataRoot {
  root: { id: string; name: string };
  /** Data-root-relative path ("estimates/2026-scenario.json") to text, for every JSON file. The engine's files_json. */
  files: Record<string, string>;
  /** Every file under the root, by the same paths; the md5 is what a later write confirms against. */
  meta: Record<string, FileMeta>;
}

const ITEM_FIELDS = "id,name,mimeType,md5Checksum,size,modifiedTime";

async function listAll(q: string, call: Call): Promise<DriveItem[]> {
  const items: DriveItem[] = [];
  let pageToken: string | undefined;
  do {
    const p = new URLSearchParams({
      q,
      fields: `nextPageToken,files(${ITEM_FIELDS})`,
      pageSize: "1000",
      spaces: "drive",
    });
    if (pageToken) p.set("pageToken", pageToken);
    const page = await driveJson<ListPage>(`${API}/files?${p}`, call);
    items.push(...(page.files ?? []));
    pageToken = page.nextPageToken || undefined;
  } while (pageToken);
  return items;
}

/** The data root folder. Exactly one must exist. */
export async function findRoot(call: Call): Promise<DriveItem> {
  const found = await listAll(ROOT_QUERY, call);
  if (found.length === 0) throw new NoDataRoot();
  if (found.length > 1) {
    throw new DriveError(
      `${found.length} folders in this Drive are marked as the tax data root; there must be one. Run taxc doctor on your Mac.`,
    );
  }
  return found[0] as DriveItem;
}

/** A Drive id inside a query string. Ids are [A-Za-z0-9_-]; anything else is refused rather than quoted. */
function idInQuery(id: string): string {
  if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new DriveError(`Google Drive sent an unexpected id: ${JSON.stringify(id)}`);
  return id;
}

/** Every file under `rootId`, by data-root-relative path. Folders are walked, not returned. */
export async function listTree(rootId: string, call: Call): Promise<Map<string, DriveItem>> {
  const files = new Map<string, DriveItem>();
  let level: { id: string; path: string }[] = [{ id: rootId, path: "" }];
  while (level.length) {
    const listed = await mapLimit(level, CONCURRENCY, async (folder) => ({
      folder,
      items: await listAll(`'${idInQuery(folder.id)}' in parents and trashed=false`, call),
    }));
    const below: { id: string; path: string }[] = [];
    for (const { folder, items } of listed) {
      const seen = new Set<string>();
      for (const item of items) {
        if (!item.name || item.name.includes("/")) {
          throw new DriveError(`A file in the data root has a name that cannot be a path: ${JSON.stringify(item.name)}`);
        }
        const path = folder.path ? `${folder.path}/${item.name}` : item.name;
        // Two items with one name make a path ambiguous: refuse rather than pick one.
        if (seen.has(item.name)) throw new DriveError(`Two items in the data root are both named ${path}. Keep one.`);
        seen.add(item.name);
        if (item.mimeType === FOLDER) below.push({ id: item.id, path });
        else files.set(path, item);
      }
    }
    level = below;
  }
  return files;
}

export const isJson = (path: string) => path.toLowerCase().endsWith(".json");

const browserFetch: Fetch = (url, init) => globalThis.fetch(url, init);

/** Find the data root, list it, and read every JSON file in it. */
export async function readDataRoot(
  token: string,
  opts: Partial<Omit<Call, "token">> = {},
): Promise<DataRoot> {
  const call: Call = { ...opts, token, fetch: opts.fetch ?? browserFetch };
  const root = await findRoot(call);
  const tree = await listTree(root.id, call);
  const meta: Record<string, FileMeta> = {};
  for (const [path, f] of [...tree].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const size = f.size === undefined ? null : Number(f.size);
    meta[path] = {
      id: f.id,
      md5Checksum: f.md5Checksum ?? null,
      size: Number.isFinite(size) ? size : null,
      modifiedTime: f.modifiedTime ?? null,
      mimeType: f.mimeType,
    };
  }
  const wanted = Object.keys(meta).filter(isJson);
  const texts = await mapLimit(wanted, CONCURRENCY, async (path) => {
    const id = idInQuery((meta[path] as FileMeta).id);
    return (await driveGet(`${API}/files/${id}?alt=media`, call)).text();
  });
  const files: Record<string, string> = {};
  wanted.forEach((path, i) => (files[path] = texts[i] as string));
  return { root: { id: root.id, name: root.name }, files, meta };
}

/** The signed-in account's address, for the quiet re-sign-in's hint. */
export async function accountEmail(
  token: string,
  opts: { fetch?: Fetch; signal?: AbortSignal } = {},
): Promise<string | null> {
  const call: Call = { token, fetch: opts.fetch ?? browserFetch, signal: opts.signal };
  const about = await driveJson<{ user?: { emailAddress?: string } }>(`${API}/about?fields=user(emailAddress)`, call);
  return about.user?.emailAddress ?? null;
}
