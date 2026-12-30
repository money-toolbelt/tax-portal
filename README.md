# tax-portal

A tax workspace that runs in the browser, published on GitHub Pages at
<https://money-toolbelt.github.io/tax-portal/>.

- You sign in with Google. The site asks for one Drive permission,
  `drive.file`: only the files it and its companion collector made.
- It reads your tax data from your own Google Drive.
- It computes the estimate in the page, with
  [tax-engine](https://github.com/money-toolbelt/tax-engine) compiled to
  WebAssembly.
- There is no server. Your data goes only between your browser and Google.

[tax-collector](https://github.com/money-toolbelt/tax-collector) is the Mac
side. It runs provider CLIs and uploads their results to the same Drive
folder.

## Screens

Built for a phone first, and installable (a web manifest and a service
worker): add it to the home screen from Safari or Chrome.

- **Overview**: the year's estimate, first. A refund or what is owed, the
  total tax, what has been paid or withheld, and the next due date.
- **Income**, **Payments**, **Deductions**: the drill-downs, from the
  engine's `tax-estimate/v1` answer.
- **Wages**, **Trading**, **Small business**, **Rental**: one section per kind
  of income, opened from the Income tab. Wages shows a card per W-2 line
  (`income.wages_by_source`) with box 1 wages and box 2 withholding, the
  employer named only where a pull and the registry say which, each
  earner's Social Security wages (boxes 3 and 7, recorded or not), and whether
  the figures came from the W-2s or from paystubs. Trading says what stays estimated until the 1099-Bs arrive
  (February 15), then the gains by month, each brokerage's short- and
  long-term results, wash sales, splits, sales by symbol and capital loss
  carryovers. Small business shows each business on
  Schedule C (`business[]`): receipts, each Part II line, net profit,
  start-up costs, equipment and the Form 4562 section 179 limits, with the
  engine's own explanation and citation for every rule it applied. A
  business not begun yet says so, with its start-up costs waiting for the
  year it begins. Then Schedule SE for each person and the
  household's QBI deduction (Form 8995), each with the engine's rule, and a
  note where Social Security wages (W-2 boxes 3 and 7) were assumed. Rental shows the Schedule E result, a card per
  property (rents, each expense line, depreciation, net) and the passive
  loss limit.
  Every rule has an "i" tip: what the rule is, why the figure is what it is,
  where the figure came from and its citation (`src/rules/catalog.ts`, linked
  to the statute at Cornell's LII or the form's IRS page); the sentences
  built from the estimate are in `src/rules/why.ts`, and the Small
  business section's in `src/rules/business.ts`.
- **Tax year**: the engine's parameters for each year, with citations.
- **Sources**: who the figures come from, every file in the data root and
  how fresh it is, the figure trails, the scenario and the engine.
- **Documents**: Tax Docs, listed from `docs-index.json`, grouped by year,
  then the inbox, then the rest. Each opens in Google Drive in a new tab, and
  the screen says when the index is out of date (`taxc docs index` refreshes
  it).

On a phone, Overview, Income, Payments and More are tabs at the bottom edge;
the other screens slide up as sheets over the tab they were opened from, and
pulling the page down reads Drive again. From 900 px the screens are a list
beside the page, and a drill-down is a page of its own. The look is the
toolbelt's own: Geist with tabular figures, white (or near-black in dark mode)
surfaces with hairline borders, one indigo accent, and green and red only for
what a figure means. The charts are hand-drawn SVG, with no chart library.

Status: being built. [docs/plan.md](docs/plan.md) is the plan: architecture,
security model, what runs where, and the phases.

## Develop

Vite, React and TypeScript; Node 24 or later; Rust (rustup) for the engine.

```sh
make verify          # lint, typecheck, tests, and a build into target/site
make dev             # the dev server, at http://localhost:5173/
make e2e             # Playwright on an iPhone (WebKit) and a Pixel (Chromium)
GOOGLE_WEB_CLIENT_ID=… make build
```

`make e2e` builds the site with a test client ID and runs `e2e/` against
`vite preview`: every screen of the demo household renders its figures, never
scrolls sideways and has 44 px tap targets; the sign-in's full-page redirect
comes back to the start address with the token in `sessionStorage`; the
service worker keeps only the site's own files and opens the app offline.
Google's sign-in and Drive's API are answered inside the test browser.
`npx playwright install chromium webkit` fetches the two browsers once.

`npm ci` installs exactly the lockfile, with install scripts off
(`.npmrc`). Every page carries a strict Content-Security-Policy: only the
site's own scripts, styles, font, manifest and service worker, and
connections to `www.googleapis.com` alone.

### The installable app

`public/manifest.webmanifest` starts the app at the site's base, which is
also the sign-in's redirect address, so signing in from the home screen comes
back into the app. The icons in `public/icons/` are drawn by `npm run icons`
(`tools/icons.ts`). `tools/pwa.ts` writes `sw.js` into the build: it keeps
the files of that build (the app shell) and answers only requests for them,
and for the app's pages when the network is down. It leaves every other host
alone and stores nothing at run time, so no Drive data or token reaches its
cache.

A browser keeps an installed worker until a new `sw.js` replaces it, so
removing the worker (or reverting the change that added it) does not take
it off phones: while offline, or when the network is slower than 4 seconds,
they would keep opening the last build it kept. To withdraw it, build with
`pwa({ withdraw: true })` in `vite.config.ts`. The build then writes a
`sw.js` that deletes this app's caches (`tax-portal-shell-*`, not the rest
of the origin's) and unregisters itself, and the page stops registering a
worker. Keep that build deployed until the installed phones have opened it.
The data root's discovery and reading contract is
[docs/data-root.md](docs/data-root.md).

### The engine

The page computes with tax-wasm, from
[tax-engine](https://github.com/money-toolbelt/tax-engine). `engine.lock`
names the tax-engine commit and the Rust version that compiles it.
`scripts/engine.sh` builds it into `target/engine/pkg`, and `make` runs the
script before typechecking, testing or building. Every input that shapes the
bytes is pinned:

- The source is the public repository, fetched at that commit (never a local
  path).
- The dependencies come from the engine's `Cargo.lock` (`--locked`).
- The compiler is the Rust version in `engine.lock`, installed with rustup.
- wasm-pack is a release download, checked against its SHA-256.
- wasm-bindgen's CLI is the version in the engine's `Cargo.lock`, built with
  `cargo install --locked`. wasm-pack downloads nothing itself
  (`--mode no-install --no-opt`).

To take a newer engine, change the commit in `engine.lock`.

The module's bytes are inlined into the page's JavaScript. The policy allows
connections only to Google's API, so the page cannot fetch a `.wasm` file.
`src/engine/engine.ts` is the one seam between the views and the engine. An
engine without `estimate` gives a typed "not ready" result rather than an
error.

### The demo household

`demo/` is an invented data root, bundled with the site. It is what a visitor
who has not signed in sees, marked "Sample data". The engine computes it in
the page as it computes a Drive's data, as of a fixed day (`DEMO_AS_OF` in
`src/demo.ts`), so its figures stay the same from one visit to the next. Its
files follow the predecessor's data contract (`estimate-scenario/v1`,
`tax-entities/v1`, `tax-trades/v1`). The tests check the scenario and the
registry against it, and check the engine's answer for the demo, trades
included.

Its trades (`trades/<year>/schw.json`) are invented sales in several months,
one of them a wash sale. The provider id `schw` only selects the engine's
reader for brokerage transaction lists; the registry entry that names it is
"Sample Brokerage (invented)", and every symbol and figure is made up.

`public/privacy.html` is served as-is at `/tax-portal/privacy.html`; the
OAuth consent screen links to it.

The client ID is a repository variable (`GOOGLE_WEB_CLIENT_ID`), not a
secret: a browser client has none.

## What never goes in this repository

Personal figures, documents, account lists, captured provider responses and
settings. Those live in the owner's Drive. Fixtures and the demo household
are invented.

## License

Copyright (C) 2026 Caleb Piekstra. Licensed under the GNU Affero General
Public License, version 3 only (AGPL-3.0-only); see LICENSE.
