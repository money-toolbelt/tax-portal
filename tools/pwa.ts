// The installable app's service worker, written into the built site once
// every other file is there, with the list of those files (the app shell)
// and a version from their bytes, so a new build installs a new cache.
//
// What it keeps: the site's own files, fetched once at install. What it never
// touches: any other host (Google's sign-in, Drive's API), any request with an
// Authorization header, anything not in the list. It stores no response at
// run time, so no Drive data or token can end up in its cache.

import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import type { Plugin } from "vite";

export const SW_FILE = "sw.js";
export const CACHE_PREFIX = "tax-portal-shell-";

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

/** The shell's paths, relative to the app's scope: "./" for the start page, then every other file. */
export function shellPaths(outDir: string): string[] {
  const files = walk(outDir)
    .map((f) => relative(outDir, f).split(sep).join("/"))
    .filter((f) => f !== SW_FILE && !f.startsWith("."))
    .sort();
  return files.includes("index.html") ? ["./", ...files.filter((f) => f !== "index.html")] : files;
}

export function shellVersion(outDir: string, paths: string[]): string {
  const hash = createHash("sha256");
  for (const p of paths) {
    hash.update(p);
    hash.update(readFileSync(join(outDir, p === "./" ? "index.html" : p)));
  }
  return hash.digest("hex").slice(0, 16);
}

/** The service worker's source, for a shell and its version. */
export function serviceWorker(paths: string[], version: string): string {
  return `// Tax portal's service worker, written by tools/pwa.ts at build time.
// It keeps the app's own files so the installed app opens offline, and leaves
// every other request alone: Google's sign-in and Drive's API are other hosts,
// and nothing fetched at run time is ever stored.
"use strict";
const CACHE = ${JSON.stringify(CACHE_PREFIX + version)};
const SHELL = ${JSON.stringify(paths)};
const scope = new URL(self.registration.scope);
const start = new URL("./", scope).href;
const shell = new Set(SHELL.map((p) => new URL(p, scope).href));
// A navigation waits this long for the network before the kept copy answers.
const NETWORK_MS = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL.map((p) => new Request(new URL(p, scope), { cache: "reload", credentials: "omit" })))),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(${JSON.stringify(CACHE_PREFIX)}) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function kept(href) {
  return caches.open(CACHE).then((cache) => cache.match(href));
}

// The network first, so a new version shows as soon as it is deployed; the
// kept copy when the network fails or is slow.
function navigate(request, href) {
  const fallback = () => kept(shell.has(href) ? href : start).then((r) => r || Response.error());
  const network = fetch(request);
  const slow = new Promise((resolve) => setTimeout(resolve, NETWORK_MS)).then(() =>
    kept(shell.has(href) ? href : start).then((r) => r || network),
  );
  // Whichever loses the race may still fail later; that is not an error.
  network.catch(() => {});
  slow.catch(() => {});
  return Promise.race([network, slow]).catch(fallback);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("authorization")) return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const href = url.origin + url.pathname;
  if (request.mode === "navigate") {
    event.respondWith(navigate(request, href));
    return;
  }
  if (!shell.has(href)) return;
  event.respondWith(kept(href).then((r) => r || fetch(request)));
});
`;
}

/**
 * The worker that takes the app's worker off every browser that installed
 * it: it deletes this app's caches (only those: the origin's cache storage
 * is shared with any other site on it) and unregisters itself. A plain
 * revert cannot do this, since a browser keeps its worker until a new
 * `sw.js` replaces it.
 */
export function withdrawalWorker(): string {
  return `// tax-portal: this site no longer runs a service worker. This one
// removes the earlier one's caches and itself.
const PREFIX = ${JSON.stringify(CACHE_PREFIX)};
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX)).map((k) => caches.delete(k))))
      .then(() => self.registration.unregister()),
  );
});
`;
}

/**
 * Writes `sw.js` into the build: the shell's worker, or with `withdraw` the
 * worker that removes it. `withdraw` also tells the page (`__PWA_WITHDRAWN__`)
 * not to register a worker again.
 */
export function pwa({ withdraw = false }: { withdraw?: boolean } = {}): Plugin {
  let outDir = "";
  let building = false;
  return {
    name: "tax-portal-pwa",
    config: () => ({ define: { __PWA_WITHDRAWN__: JSON.stringify(withdraw) } }),
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
      building = config.command === "build";
    },
    closeBundle() {
      if (!building) return;
      if (withdraw) {
        writeFileSync(join(outDir, SW_FILE), withdrawalWorker());
        return;
      }
      const paths = shellPaths(outDir);
      writeFileSync(join(outDir, SW_FILE), serviceWorker(paths, shellVersion(outDir, paths)));
    },
  };
}
