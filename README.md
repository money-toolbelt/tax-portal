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

Status: being built. [docs/plan.md](docs/plan.md) is the plan: architecture,
security model, what runs where, and the phases.

## Develop

Vite, React and TypeScript; Node 24 or later; Rust (rustup) for the engine.

```sh
make verify          # lint, typecheck, tests, and a build into target/site
make dev             # the dev server, at http://localhost:5173/
GOOGLE_WEB_CLIENT_ID=… make build
```

`npm ci` installs exactly the lockfile, with install scripts off
(`.npmrc`). Every page carries a strict Content-Security-Policy: only the
site's own scripts and styles, and connections to `www.googleapis.com` alone.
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
who has not signed in sees, labelled "Demo household (invented)". Its files
follow the predecessor's data contract (`estimate-scenario/v1`,
`tax-entities/v1`), and the tests check them against it.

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
