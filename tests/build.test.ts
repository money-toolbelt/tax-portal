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
});
