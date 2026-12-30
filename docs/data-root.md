# The data root: how the portal finds and reads it

The data root is the Google Drive folder that holds one household's tax data.
The collector (`taxc`) creates it and writes to it. The portal reads it in the
browser with the signed-in user's own token. This page is the contract between
the two. Code: `src/drive/root.ts`.

## Discovery

The portal signs in with the `drive.file` scope, so Drive shows it only the
files that the app's Cloud project created or that the user opened with it.
It never sees the rest of the Drive. The collector's Desktop client and the
portal's Web client sit in the same Cloud project, so the portal sees what
the collector created.

The data root is the one folder that matches this query:

```text
properties has { key='taxWorkspace' and value='root' }
  and mimeType='application/vnd.google-apps.folder'
  and trashed=false
```

- The collector sets `properties: {"taxWorkspace": "root"}` when it creates
  the folder.
- The mark is a public `properties` pair, not a private `appProperties`
  one. Google documents `appProperties` as private to "the requesting app"
  and does not say whether that app is the OAuth client or the Cloud
  project. If it is the client, the collector's Desktop client would set a
  mark that the portal's Web client cannot see. A public property is
  visible to every app. The scope still keeps other apps' folders out:
  `drive.file` shows the portal only the files that its own Cloud project
  created.
- The folder's name and place in the Drive do not matter. The owner may
  rename or move it.
- No match: the portal says there is no data yet and that `taxc` creates it.
- More than one match: the portal refuses to pick one and names
  `taxc doctor`. A household has exactly one data root.

## Reading

1. The portal lists the root with `'<id>' in parents and trashed=false`,
   page by page (`nextPageToken`), and walks every subfolder the same way.
2. Each file's path is relative to the root and joined with `/`, with no
   leading slash: `estimates/2026-scenario.json`. It records each file's
   `id`, `md5Checksum`, `size`, `modifiedTime` and `mimeType`.
3. It downloads every file whose name ends in `.json` (`alt=media`). Other
   files (Markdown notes, PDFs) are listed but not read.
4. It runs at most 6 requests at once, listing or reading.
5. Each request has a 30-second limit. A busy answer is retried twice,
   after 0.5 and 1.5 seconds: a `429`, a `5xx`, or a `403` whose reason is
   `rateLimitExceeded`, `userRateLimitExceeded` or `backendError`. Any other
   error, such as a `403` for a permission, ends the read.

The result is a map from path to file text. This is the engine's input as is:
tax-wasm's functions take it as `files_json`, a JSON object from path to
content.

The portal refuses to read, rather than guess, in these cases:

- Two items in one folder share a name, so their path is ambiguous.
- A name contains `/`.

Every request has these properties:

- It goes to `https://www.googleapis.com/drive/v3`.
- It carries the token in an `Authorization: Bearer` header.
- It sends no cookies (`credentials: "omit"`) and no referrer.
- It skips the cache (`cache: "no-store"`).

A `401` means the sign-in has ended. The portal drops the token and offers to
sign in again.

## Layout

The files under the root follow the predecessor's data contract: entities,
`estimates/<year>-scenario.json` (`estimate-scenario/v1`), ledgers, captures
and the per-year folders. Each file names its own `schema`. The demo
household in `demo/` is a small, invented example of the layout.

## The documents index

`docs-index.json` (`tax-docs-index/v1`) is written by `taxc docs index` and
lists each document of Tax Docs with its Drive id, path, year, place
(`year`, `inbox` or `other`), the entities that claim it and the forms its
name carries. The Documents screen (`src/docs/index.ts`,
`src/screens/Documents.tsx`) groups the documents by year, then the inbox,
then the rest. Each one opens in Google Drive in a new tab, at a link made
from its id (`https://drive.google.com/open?id=<id>`), never from a URL in the
file. An entry without a `path`, or whose `id` is not a Drive id
(`[A-Za-z0-9_-]`), is left out. A `schema` other than `tax-docs-index/v1`, or a
file that is not JSON, is reported as unreadable. The portal never reads a
document's bytes.

The index is out of date when any of these holds, checked in this order.
This is taxc's own rule (`stale_reason` in tax-collector's `src/docs.rs`):

| Reason | When |
|---|---|
| `unattributed` | It has no `attribution` object |
| `attribution_failed` | `attribution.error` is not null |
| `entities_changed` | `attribution.entities_md5` is not Drive's `md5Checksum` of the data root's `entities.json` now; null against a file, or a value against no file, also differs |
| `expired` | Now is a whole second or more past `stale_after` (whole seconds are compared, as taxc does), or `stale_after` is not `YYYY-MM-DDTHH:MM:SSZ` |

When it is out of date, the screen says why and that `taxc docs index`
refreshes it. The demo household's index is read as of the demo's own day,
so it reads as current.

## Writing (later phases)

A write from the portal confirms before it writes. It re-reads the file's
metadata and checks that `md5Checksum` still equals the one recorded when
the view was computed. If the file changed in the meantime (for example, the
collector ran), the portal refuses the write and reloads. The checksums the
reader records are for this.
