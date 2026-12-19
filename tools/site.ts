// The site's build-time parts: the Content-Security-Policy every page carries,
// and the Google web client ID written into index.html. Both go in through a
// Vite plugin, so the built page and the dev server get them the same way.
//
// The client ID is the site's public name at Google, not a secret. Without one
// the site builds, and its sign-in says it is not set up.

import type { Plugin } from "vite";

export const CLIENT_ID = /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/;

/**
 * The policy of the built site: only its own scripts, styles, font and
 * icons, and Google's API. The installable app adds two, both this site
 * only: its manifest (manifest-src) and its service worker (worker-src).
 */
export const CSP = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "connect-src https://www.googleapis.com",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

// The dev server injects inline scripts and styles (hot reload) and talks over
// a websocket; none of that is in the built site.
const DEV_CSP = [
  "default-src 'none'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "connect-src 'self' ws: https://www.googleapis.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

/** The client ID from the environment: "" when unset, an error when malformed. */
export function clientIdFrom(env: Record<string, string | undefined>): string {
  const id = (env.GOOGLE_WEB_CLIENT_ID ?? "").trim();
  if (id && !CLIENT_ID.test(id)) throw new Error("GOOGLE_WEB_CLIENT_ID is not a Google web client ID");
  return id;
}

const attr = (s: string) => s.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

/** Fill index.html's placeholders: the policy and the client ID. */
export function fillPage(html: string, { csp, clientId }: { csp: string; clientId: string }): string {
  for (const key of ["{{CSP}}", "{{GOOGLE_WEB_CLIENT_ID}}"]) {
    if (!html.includes(key)) throw new Error(`index.html has no ${key}`);
  }
  return html.replace("{{CSP}}", attr(csp)).replace("{{GOOGLE_WEB_CLIENT_ID}}", attr(clientId));
}

export function site(env: Record<string, string | undefined> = process.env): Plugin {
  let csp = CSP;
  const clientId = clientIdFrom(env);
  return {
    name: "tax-portal-site",
    configResolved(config) {
      csp = config.command === "build" ? CSP : DEV_CSP;
    },
    transformIndexHtml: {
      order: "pre",
      handler: (html) => fillPage(html, { csp, clientId }),
    },
  };
}
