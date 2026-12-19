// The built site, end to end: vite build into a scratch folder.

import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";
import { describe, expect, test } from "vitest";
import { CSP } from "../tools/site";

const ID = "123456789012-abcdefghijklmnop.apps.googleusercontent.com";

async function built(clientId: string): Promise<string> {
  const outDir = join(mkdtempSync(join(tmpdir(), "tax-portal-")), "site");
  const before = process.env.GOOGLE_WEB_CLIENT_ID;
  process.env.GOOGLE_WEB_CLIENT_ID = clientId;
  try {
    await build({ logLevel: "silent", build: { outDir } });
  } finally {
    if (before === undefined) delete process.env.GOOGLE_WEB_CLIENT_ID;
    else process.env.GOOGLE_WEB_CLIENT_ID = before;
  }
  return outDir;
}

describe("vite build", { timeout: 60_000 }, () => {
  test("the client ID and the strict policy are written into the page", async () => {
    const out = await built(ID);
    const html = readFileSync(join(out, "index.html"), "utf8");
    expect(html).toContain(`<meta name="google-client" content="${ID}">`);
    expect(html).toContain(`content="${CSP}"`);
    expect(html).not.toContain("{{");
    // Only the site's own scripts, and none inline.
    for (const m of html.matchAll(/<script\b[^>]*>/g)) expect(m[0]).toMatch(/src="\/tax-portal\/assets\//);
    expect(html).not.toMatch(/<script\b[^>]*>[^<]+<\/script>/);
    expect(html).not.toMatch(/\sstyle="/);
  });

  test("without a client ID the site still builds, saying sign-in is not set up", async () => {
    const out = await built("");
    expect(readFileSync(join(out, "index.html"), "utf8")).toContain('<meta name="google-client" content="">');
  });

  test("a malformed client ID fails the build", async () => {
    await expect(built("not-an-id")).rejects.toThrow(/not a Google web client ID/);
  });

  test("the engine ships once, inside the JavaScript: no .wasm file to fetch", async () => {
    const out = await built("");
    const assets = readdirSync(join(out, "assets"));
    expect(assets.filter((f) => f.endsWith(".wasm"))).toEqual([]);
    const engineChunk = assets.find((f) => /^wasm-.*\.js$/.test(f)) as string;
    expect(readFileSync(join(out, "assets", engineChunk), "utf8")).not.toMatch(/_bg\.wasm['"],\s*import\.meta\.url/);
  });

  test("the privacy page is served beside the app, with its own policy", async () => {
    const out = await built("");
    expect(readdirSync(out)).toEqual(expect.arrayContaining(["index.html", "privacy.html", "site.css", "assets"]));
    const privacy = readFileSync(join(out, "privacy.html"), "utf8");
    expect(privacy).toMatch(/http-equiv="Content-Security-Policy"/);
    expect(privacy).not.toMatch(/<script/);
  });

  test("the installable app: a manifest, its icons, and a service worker that keeps the shell", async () => {
    const out = await built("");
    const html = readFileSync(join(out, "index.html"), "utf8");
    expect(html).toContain('<link rel="manifest" href="/tax-portal/manifest.webmanifest">');
    expect(html).toContain('<link rel="apple-touch-icon" href="/tax-portal/icons/apple-touch-icon.png">');
    expect(html).toMatch(/viewport-fit=cover/);
    const manifest = JSON.parse(readFileSync(join(out, "manifest.webmanifest"), "utf8")) as {
      start_url: string;
      scope: string;
      display: string;
      icons: { src: string; sizes: string; purpose: string }[];
    };
    // The start address is the sign-in's redirect address: the site's base.
    expect(manifest).toMatchObject({ start_url: "./", scope: "./", display: "standalone" });
    expect(manifest.icons.map((i) => `${i.sizes} ${i.purpose}`)).toEqual(["192x192 any", "512x512 any", "512x512 maskable"]);
    for (const i of manifest.icons) expect(readdirSync(join(out, "icons"))).toContain(i.src.replace("icons/", ""));

    const sw = readFileSync(join(out, "sw.js"), "utf8");
    const shell = JSON.parse(/const SHELL = (\[.*\]);/.exec(sw)?.[1] ?? "[]") as string[];
    expect(shell[0]).toBe("./");
    expect(shell).toEqual(expect.arrayContaining(["privacy.html", "manifest.webmanifest", "icons/icon-192.png"]));
    expect(shell.filter((p) => p.startsWith("assets/") && p.endsWith(".js")).length).toBeGreaterThan(0);
    expect(shell).not.toContain("sw.js");
    // Only this site's own files: no other host is named in the worker at all.
    expect(sw).not.toMatch(/googleapis|accounts\.google|https?:\/\//);
  });
});

