# Plan: a remote, open-source tax workspace

This plan rebuilds a private, single-machine tax tool as public repositories in
the money-toolbelt organization. It reaches the same capabilities from any
browser. The owner's Google Drive is the only data store. Google sign-in in
the browser is the only way to see personal data. No server we run ever holds
that data.

The predecessor is a private Rust CLI and Tauri desktop app (`tax`). It has:

- an estimate engine: federal, plus a state part-year layer;
- figure provenance and decision ledgers;
- provider pulls through about 15 family CLIs;
- paystub histories and a realized-gains replay;
- Schedule E;
- a document checklist and document intake;
- form previews and exports.

It runs only on the owner's Mac, and its data root is a Drive folder it reads
through the full `drive` scope. This plan calls it "the predecessor".

## Principles

1. **Public mechanism, private data.** Repositories hold code, cited tax-law
   parameters and invented fixtures. Personal figures, documents, account
   lists and settings live in Drive. They never go in a repository, a pull
   request, an issue, an Actions log or this plan.
2. **The browser computes.** The engine compiles to WebAssembly. The portal
   reads JSON from Drive with the signed-in user's own token and computes in
   the page. Nothing is sent to a server we run, because there is none.
3. **The Mac collects only what needs the Mac.** Provider portals that need
   a browser session or the Keychain run on the Mac, which uploads results to
   Drive (the creator-portal pattern). A source reachable without the Mac
   moves off it, and never to a public repository's Actions.
4. **Free services only, or our own.** A service qualifies only if it is
   free permanently at one household's scale, with no card on file and no
   billing account: GitHub Pages, public-repository Actions, Google Drive,
   Google Cloud's free OAuth and Drive API quota, Apps Script on a consumer
   account. A free trial, a time-limited free tier or a capped tier the
   household outgrows does not qualify.
5. **The predecessor keeps working until cutover.** Nothing retires until
   the [cutover criteria](#7-migration-and-cutover) hold.

## 1. Architecture

```text
 Owner's Mac (launchd)                     Google Drive (owner's account)
┌──────────────────────────┐   drive.file   ┌───────────────────────────────┐
│ taxc  (tax-collector)    │ ─────────────▶ │ data root (created by taxc):  │
│  · runs provider CLIs    │   upload JSON  │  entities, scenarios, ledgers,│
│  · derives pulled figures│                │  captures, docs index, notes  │
│    with tax-core         │ ◀───────────── │                               │
│  · indexes documents     │   read state   │ Tax Docs (existing documents, │
│  · --json for agents     │                │  PDFs; linked, not copied)    │
└──────────────────────────┘                └───────────────────────────────┘
                                                  ▲  drive.file, hourly token
                                                  │  (browser ⇄ Google only)
                                         ┌────────┴──────────────────────┐
                                         │ tax-portal (GitHub Pages PWA) │
                                         │  · Google sign-in             │
                                         │  · tax-engine compiled to WASM│
                                         │  · views + guarded writes     │
                                         └───────────────────────────────┘
```

## 2. Repositories

| Repository | Visibility | Holds | Never holds |
|---|---|---|---|
| `money-toolbelt/tax-engine` | Public, AGPL-3.0-only | Rust workspace with three parts. **tax-core** is the pure engine: estimate, realized gains, Schedule E, forms, exports, provenance, and data-contract types and schemas. **tax-wasm** is the wasm-bindgen wrapper with an npm package for the portal. The third part is the cited tax-year parameter files. | Figures, scenarios, captures |
| `money-toolbelt/tax-portal` | Public, AGPL-3.0-only | The GitHub Pages PWA: sign-in, the Drive reader and writer, views, and a demo mode on an invented household. Also this plan. | A client secret (a browser client has none), any data |
| `money-toolbelt/tax-collector` | Public, AGPL-3.0-only | `taxc`, the Mac CLI: provider orchestration, Drive upload via `pk-cli-drive` (`drive.file`), the launchd schedule, a document index, and `--json` read commands that agents use. | The owner's provider list, profiles, or schedules. Those are a settings file in the data root. |
| Drive data root | Private (the owner's Drive) | Every personal fact: registry, scenarios, ledgers, captures, notes, document index, collector settings | — |

The provider CLIs keep their own repositories and visibility. The shared
crates come from `cli-common`. Agent skills move to the piekstra-plugins
marketplace and drive `taxc --json`.

The mechanism-vs-policy split works like this:

- Tax law (parameters with citations) is public mechanism.
- Which providers the owner uses, with which profiles, on what schedule, is
  policy. It lives in Drive as `collector.json` in the data root.
- Strategy notes and decisions are personal. They live in the data-root
  ledgers.

## 3. Data flow

1. **Collect (Mac).** `taxc pull` runs on a launchd schedule.
   1. It reads `collector.json` and the registry from the data root.
   2. It runs each provider CLI. It branches on the family's exit codes,
      never on message text: 3 means sign-in needed, 4 means not published
      yet, 5 means the provider is down.
   3. It writes captures and pulled figures with provenance stamps.
   4. It records each run's status in `collector-status.json`, which the
      portal shows.
   5. A run nobody watches never raises a Keychain dialog. It stops and
      records why.
2. **Index documents (Mac).**
   1. `taxc docs index` walks the existing Tax Docs tree. This needs a
      broader read; see [§4](#4-security-model-and-auth).
   2. It detects entity, form and year from file names and PDF text. PDF
      text comes from `pdftotext` on the Mac.
   3. It writes `docs-index.json`: each document's id, name, attribution and
      Drive link, plus the time the index was generated.
   4. The portal shows the index and opens a document in Drive itself, under
      the owner's own Drive session. The app never reads the PDF.
   5. The portal shows when the index was generated, and marks it stale when
      that is older than the collector's schedule allows.
3. **View and compute (browser).**
   1. The portal signs in and lists the data root.
   2. It fetches the JSON files in parallel and hands them to tax-wasm.
   3. tax-wasm returns the same DTOs the predecessor's `--json` prints. Its
      React views consume those DTOs through one seam (`call()`), so they
      port with their DTO types intact.
4. **Write (browser or Mac).**
   - Hand figures (with their source and rationale), decisions, facts,
     checklist skips and registry edits write to Drive.
   - Each write re-reads the file and confirms its `md5Checksum` matches what
     the view was computed from. This is the predecessor's confirm-before-write
     rule. A changed file refuses the write and reloads the view.
   - Captures are written only by the collector.
5. **Agents.** The owner's own agent reads the same data two ways: through
   `taxc … --json` on the Mac, or through a Google Drive connector anywhere.
   The skills drive `taxc`.

## 4. Security model and auth

### Who can read what

| Party | Can read | Cannot read |
|---|---|---|
| Anyone on the internet | The three repositories, the portal's code, demo mode on invented data | Any personal data. No personal file is on Pages or in a repository. |
| GitHub Actions | Repository code; the public web client ID (a repository variable, not secret) | Drive. No Drive token, provider credential or brokerage key is ever a secret of these repositories. |
| The portal, in the owner's signed-in browser | Files the app's Cloud project created or was granted (`drive.file`), for about an hour per token | The rest of the owner's Drive |
| The Apps Script project (phase 6) | Under `drive.file` in the shared Cloud project: the data root, written only under `apps-script/`. Read-only provider keys in its Script Properties. | Anything else in Drive; any key that can trade or move money. It is owned by the owner's account and never shared or deployed. |
| `taxc` on the Mac | The same `drive.file` set, through its Desktop client sealed in its Keychain vault. Tax Docs, read only, through `gdrv`'s own Mac sign-in, for the document index. Provider CLIs' own Keychain items. | Anything outside the data root and Tax Docs; it never writes to Tax Docs before cutover |
| Google | What it already holds in Drive | — |
| Another Google user signing in to the portal | Their own Drive only. The app holds no list of users and no shared data. | The owner's data |

### Sign-in

- The portal signs in with a plain OAuth redirect (`response_type=token`),
  as creator-portal does. Only its own scripts run.
- The token is kept in `sessionStorage` until it expires, and the login hint
  in `localStorage`. Re-sign-in is quiet (`prompt=none`).
- Fetches go with `credentials: "omit"`, `no-referrer` and `no-store`.
- A strict Content-Security-Policy limits `connect-src` to
  `https://www.googleapis.com`. The redirect flow never calls
  `oauth2.googleapis.com`, so the policy leaves it out.

### Drive scope (decision D1: `drive.file`)

| Scope | Google's class | What it sees | Cost |
|---|---|---|---|
| `drive.file` (recommended) | Non-sensitive | Files the app's Cloud project created or the user picked | Needs a one-time migration (below). The app is published with no Google review and no warning screen. |
| `drive.readonly` | Restricted | All of Drive, read-only | An unverified-app warning screen and a lifetime cap of 100 users. Verification means a paid security assessment. Remote writes are impossible. |
| `drive` (what the predecessor uses) | Restricted | All of Drive, read and write | As for `drive.readonly`, plus full write over the owner's whole Drive from a web page |

Under `drive.file`, every OAuth client in one Cloud project sees the files
any of them created. The Mac's Desktop client and the portal's Web client
therefore share one project. creator-portal runs this exact pairing in
production.

Decision D1 chose `drive.file`. The migration works like this:

- `taxc migrate` copies the predecessor's JSON state into a new data root
  that `taxc` creates, so the app owns every file it reads and writes. It
  reads the old data root through the predecessor's existing sign-in or the
  local Drive mount.
- The migration only reads. Tax Docs and the predecessor's data root stay
  unchanged, and the predecessor keeps reading them, until cutover.
- Documents are not copied. Tax Docs stays the one place the PDFs live.
  `taxc` writes an index of each document: name, form, year, entity and its
  Drive file id. The portal lists documents from that index and opens each
  one in Drive by its link, under the owner's own Google session.
- A file is copied into the data root only where the portal must read its
  contents in the browser. The Mac extracts figures from documents, so this
  is rare.
- A new document dropped into Tax Docs reaches the index on the next
  `taxc docs index`. That command reads Tax Docs through `gdrv`, the family
  Drive CLI. `gdrv` has its own sign-in on the Mac, with its own OAuth client
  and project, and does not retire with the predecessor. `taxc` runs
  `gdrv … --json` and never holds that credential itself. The sign-in stays
  on the Mac and never reaches the browser. The portal's Cloud project keeps
  `drive.file` as its only scope.
- A document uploaded from the portal goes to an app-created `inbox/`.

Sources:

- [Drive scope classes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
- [restricted-scope verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification)
- [unverified apps and testing mode](https://support.google.com/cloud/answer/15549945)
- [cross-client consent within a project](https://developers.google.com/identity/protocols/CrossClientAuth)

### The consent screen

- One new Cloud project holds the Drive API, an External consent screen
  branded on the Pages site (home page, privacy page, authorized domain
  `money-toolbelt.github.io`) and the single `drive.file` scope.
- The app is published to *In production*, so tokens do not end after 7 days
  as they do in Testing.
- It has a Desktop client for `taxc` and a Web client with origin
  `https://money-toolbelt.github.io` and redirect
  `https://money-toolbelt.github.io/tax-portal/`.
- The `google-cloud-console` skill sets all of this up. The owner signs in to
  its browser profile once and approves the publish.

## 5. Collection: what runs where

The rule is that no brokerage, bank or payroll credential is ever a GitHub
Actions secret of a public repository. A source that can be pulled without
the Mac runs either inside the owner's own Google account or in the owner's
browser.

The Google-account option is an Apps Script project with a time-driven
trigger. Its secret sits in Script Properties, and it writes JSON straight to
the data root. A consumer account's quotas are free and far above one
household's needs:

- 20,000 URL fetches a day;
- 6 minutes per run;
- 90 minutes of trigger time a day.

([quotas](https://developers.google.com/apps-script/guides/services/quotas)).
Apps Script can call only real APIs. It cannot drive a portal sign-in or a
second factor.

Decision D3 is **no aggregator**. Collection stays with the family's own
CLIs on the Mac, which upload to Drive. Apps Script pulls only two kinds of
source:

- a provider API whose key does not expire **and can be issued read-only**;
- public records that need no sign-in.

Everything else stays on the Mac: Gmail attachments, portal sign-ins, and
any provider that offers no read-only key.

Rules for the script:

- **Credentials.** Only a read-only key goes into Script Properties. A key
  that can place orders or move money stays in the Mac's Keychain. The
  script is owned by the owner's Google account. It is never shared, never
  deployed as a web app or API executable, and holds no other secret.
- **Drive access.** The script runs in the same standard Cloud project as
  the portal and `taxc`, not Apps Script's default project. Its manifest
  lists `drive.file` and the fetch scope only, so under D1 it sees the data
  root and nothing else. Phase 6 first checks that a file the script writes
  is visible to the portal and to `taxc`. If it is not, the script writes
  nothing and the source stays on the Mac. It never falls back to a broader
  Drive scope.
- **One writer per file.** The script writes only under the data root's
  `apps-script/` folder, one file per source. `taxc` never writes there, and
  the script writes nowhere else.
- **Status.** Each run writes `apps-script/status.json`, holding each
  source's last success and last error. The portal's collector view shows it
  beside `collector-status.json`. A source past its schedule is marked stale.
- **Key scope and expiry.** Before a provider moves, phase 6 confirms that
  its key can be issued read-only; one that cannot stays on the Mac. Some
  providers do not document whether their keys expire; Alpaca's
  documentation, for one, says neither whether its keys expire nor whether
  they can be read-only. Phase 6's exit check is the
  first verification, and the status file catches a key that stops working
  later. A source whose key fails goes back to the Mac.

The table classifies provider CLIs by how they sign in, which decides where
they can run. Which providers a household uses is policy: the per-provider
table lives in the owner's Drive, next to `collector.json`, not here.

| How the provider signs in | Pulled without the Mac? | Runs (phase 2) | Target |
|---|---|---|---|
| API key that does not expire and can be issued read-only | Yes | Mac | Apps Script in the owner's Google account. Alpaca qualifies only if its key can be scoped read-only; otherwise it stays on the Mac. |
| OAuth whose refresh needs a person: Schwab's refresh token lasts 7 days ([schwab-py notes](https://schwab-py.readthedocs.io/en/latest/_sources/getting-started.rst.txt)); E*TRADE's token ends at midnight US Eastern ([token renewal](https://apisb.etrade.com/docs/api/authorization/renew_access_token.html)) | No | Mac | Mac |
| An export the owner downloads (CSV, a statement snapshot) | Yes, once the file is in Drive | Mac | The portal parses a file dropped in the data root's inbox |
| A portal session kept in the Keychain | No | Mac | Mac |
| A browser behind bot protection | No | Mac | Mac |
| Public records, no sign-in | Yes | Mac | Apps Script, where the site accepts requests from Google's servers; otherwise the Mac |
| Documents in Google Drive or Gmail | Yes | Mac (index) | Mac (`gdrv` for Drive, `gro` for Gmail attachments) |

### Aggregators considered for D3

None is free permanently at one household's scale. Neither SnapTrade nor
Plaid documents realized gains or 1099 detail, so the brokers' 1099s would
still come through the CLIs either way.

| Aggregator | Why it does not qualify |
|---|---|
| SnapTrade Personal | $0 with no card and 20 connections. Its docs say Personal is "currently completely free" ([billing](https://docs.snaptrade.com/docs/billing)) and "free for a limited time" ([pricing](https://snaptrade.com/pricing)). It holds the broker tokens and a copy of the data. |
| Plaid Trial | 10 production connections for the team's lifetime. Removing one does not free a slot ([billing](https://plaid.com/docs/account/billing/)). |
| SimpleFIN Bridge | Paid: $15 a year ([bridge](https://bridge.simplefin.org)) |
| Teller | Banks only; terms for personal use not published ([teller.io](https://teller.io/)) |
| Akoya, MX, Finicity | No free production tier |

Brokers' own free OAuth APIs do not help with unattended pulls either.
Schwab's refresh token needs a person every 7 days and E*TRADE's every day,
so neither can run without someone signing in.

## 6. A model in the portal (decision D2: none)

The portal has no model. The owner's condition was a model that runs on the
user's own Gemini subscription, and Google offers no way for a third-party
site to do that. The owner's own agent reads the data through a Drive
connector or `taxc --json`, as with the predecessor, which removed its
embedded model on 2026-10-26.

Revisit this if Google opens subscription benefits to third-party apps.
The findings that led here follow.

**A consumer Google AI Pro or Ultra subscription cannot be used by a third-party
site.** Google: "Google AI plan benefits for developer usage apply only
within the Google AI Studio web interface. Direct use of the Gemini API …
is billed and managed separately"
([source](https://ai.google.dev/gemini-api/docs/google-ai-plans)). Gemini
CLI's personal-account login stopped serving the consumer tiers on
2026-06-18 ([source](https://developers.google.com/gemini-code-assist/docs/deprecations/code-assist-individuals)).
Gemini in Drive's side panel has no developer API.

| Option | Who pays | Data goes to | Fit for a static site |
|---|---|---|---|
| A. No embedded model (status quo). The owner's agent reads Drive through a connector or `taxc --json`. | Nobody new | The owner's agent provider | Yes; nothing to build beyond good JSON |
| B. Chrome's built-in Prompt API (Gemini Nano) | Nobody | Nowhere; runs on the device | Yes, on desktop Chrome 148 or later. Needs 22 GB free disk and a 4 GB+ GPU, or 16 GB RAM. Small model. ([docs](https://developer.chrome.com/docs/ai/prompt-api)) |
| C. Gemini API with the owner's own key, pasted into the portal and kept only in that browser | The owner's Cloud project, pay as you go | Google's Gemini API | Yes. The free tier's data terms differ, so use only a billed key for tax data. |
| D. Gemini API with the signed-in user's OAuth token (`generative-language` scopes) | The portal's Cloud project, unless the request names the user's own project | Google's Gemini API | With caveats: adds a scope to the consent screen, whose sensitivity class Google does not document; file upload reportedly needs a key ([OAuth guide](https://aistudio.google.com/docs/oauth)) |
| E. Firebase AI Logic (client SDK) | The Firebase project owner; free tier on Spark | Google, through Firebase | Yes, with App Check. Adds a Firebase project to a site that otherwise needs none. ([pricing](https://firebase.google.com/docs/ai-logic/pricing)) |

The owner chose **A**. B through E were declined, because none of them uses
the user's own subscription.

## 7. Migration and cutover

### Parity

`docs/parity.md` lists every predecessor command with its new home:

- tax-wasm in the portal;
- `taxc` on the Mac;
- both;
- retired, with the owner's agreement.

Each row is marked when its new home passes its tests. The predecessor's
command groups map as follows:

| Predecessor | New home |
|---|---|
| `estimate` and its modes, `forms`, `params`, `withholding`, `paycheck`, `optimize`, `next`, `holdings`, `positions`, `gifts`, `amortize` | tax-core: the portal through tax-wasm, and `taxc` natively |
| `pull`, `fetch`, `market` collection, `docs detect` and `docs file`, `returns ingest` | `taxc` (needs the Mac or PDF text) |
| `note figure`, `note decide`, `facts`, `checklist skip`, `entities update` | Portal writes and `taxc` |
| `export 8949`, `amend build` | tax-core; the portal downloads the file |
| `drive`, `sync`, `self-update`, `gui`, `doctor` | `taxc drive`, `taxc doctor` (collector health). The cache and the desktop app retire. |

### Cutover criteria

All must hold:

1. Every parity row is done or retired.
2. For every tax year with a scenario, the new engine's estimate JSON equals
   the predecessor's on the owner's real data. The comparison runs on the
   Mac, and its output is never committed.
3. The collector ran its schedule for 14 consecutive days with no missed or
   silently failed run, as `collector-status.json` shows.
4. One full season-prep pass was done from a phone with no Mac session:
   checklist, documents, estimate, forms preview, a hand figure, a decision.
5. The four agent skills (intake, season prep, reconcile, interview) drive
   `taxc` and are published.

Timing: the predecessor stays authoritative through the tax-year-2026 filing
(April 2027) unless the criteria hold well before it. Nothing switches
mid-filing.

### What retires at cutover

- The `tax` binary and the Tax.app desktop app.
- The predecessor's Drive sign-in: its Keychain vault and its OAuth client.
- Its self-hosted CI on the owner's Mac.
- The predecessor's plugin skills.

The private predecessor repository is archived and stays private. The old
data root stays in Drive, read-only, until the owner decides otherwise.

## 8. Actions minutes

The predecessor is private. It ran 163 CI runs totalling about 7,700
run-minutes from 2026-11-14 to 2026-12-14. They ran on a self-hosted runner
on the owner's Mac, because the free plan's 2,000 private minutes a month
would not cover them.

Public repositories run on GitHub-hosted standard runners at no cost. So:

- CI leaves the owner's Mac entirely.
- Linux runners are the default; macOS (10× the price on private
  repositories) is kept for release builds only.
- Deploying the portal to Pages costs no minutes against any quota.

The collector's macOS-only code is checked on Linux with the macOS parts
behind a feature, plus one macOS job on releases.

## 9. Phases

Each phase ships through reviewed pull requests. Builders run at most three
at a time.

| Phase | Delivers | Exit check |
|---|---|---|
| 0. Plan | This document. The three repositories created per `new-repo`. Decisions D1 and D2 asked. | Repositories protected, reviewer bot has write access, CI green |
| 1. Engine in the browser | tax-core holds the federal and state estimate with params, plus golden tests on invented households. tax-wasm wraps it. The portal has demo mode (invented household, computed in the page) and signed-in mode, which reads a scenario from Drive and shows the estimate. The Cloud project and clients exist. | The new engine and the predecessor give identical estimate JSON on every invented fixture. The portal is live on Pages. A signed-in owner sees an estimate computed from their own scenario. |
| 2. Collector | `taxc`: `drive login` (`drive.file`), `migrate`, `pull` (provider orchestration, exit-code branching, provenance stamps), `docs index`, `schedule install`, `doctor`, `--json` reads. | Migrated data root matches the old one file by file (checked on the Mac). Seven days of scheduled runs. |
| 3. Views | Portal ports of Overview, Estimates (history, changes, split), Accounts, Holdings, Forms, Decisions, Knowledge, Documents, Checklist, and collector status | Each view renders the owner's data; demo-mode screenshots in each pull request |
| 4. Remote writes | Hand figures with their trail, decisions, facts, checklist skips, registry edits, inbox upload; all confirm before writing | A write that races a collector run is refused and reloads |
| 5. The rest | Realized-gains export (8949 TXF and CSV), returns ingest, amend, market, deductions | Parity table complete except no-Mac sources |
| 6. Beyond the Mac | Apps Script pulls of API-key providers and public records into the data root | Each pulls with the Mac off for 7 days; a failure moves that source back to the Mac |
| 7. Cutover | §7 criteria | The owner confirms |

## Decisions

Each decision is asked one at a time, and its answer is recorded here.

| Id | Question | Recommendation | Answer |
|---|---|---|---|
| D1 | Drive scope for the portal and collector | `drive.file`, with a migrated, app-created data root | `drive.file`; documents indexed and linked, not copied (2026-12-14) |
| D2 | A model in the portal | A now (the original recommendation also offered B as an experiment) | None: no subscription route exists for third-party sites (2026-12-14) |
| D3 | An aggregator for no-Mac pulls, and where it runs | No aggregator; Apps Script only for read-only keys that do not expire, and public records | No aggregator, no exception; own CLIs on the Mac (2026-12-14) |
