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

Vite, React and TypeScript; Node 24 or later.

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
