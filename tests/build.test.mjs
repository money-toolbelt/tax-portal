import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const build = (env) => {
  const out = join(mkdtempSync(join(tmpdir(), "tax-portal-")), "site");
  execFileSync("node", ["site/build.mjs", out], { env: { ...process.env, ...env } });
  return out;
};

test("the build copies the pages and leaves the build script out", () => {
  const files = readdirSync(build({ GOOGLE_WEB_CLIENT_ID: "" })).sort();
  assert.deepEqual(files, ["index.html", "privacy.html", "site.css"]);
});

test("the client ID is written into the page", () => {
  const id = "123456789012-abcdefghijklmnop.apps.googleusercontent.com";
  const html = readFileSync(join(build({ GOOGLE_WEB_CLIENT_ID: id }), "index.html"), "utf8");
  assert.match(html, new RegExp(`content="${id.replaceAll(".", "\\.")}"`));
  assert.doesNotMatch(html, /\{\{/);
});

test("a value that is not a client ID is refused", () => {
  const r = spawnSync("node", ["site/build.mjs", join(tmpdir(), `tp-${process.pid}`)], {
    env: { ...process.env, GOOGLE_WEB_CLIENT_ID: "not-an-id" },
  });
  assert.equal(r.status, 1);
});

test("every page carries a Content-Security-Policy and no third-party script", () => {
  for (const page of ["index.html", "privacy.html"]) {
    const html = readFileSync(join("site", page), "utf8");
    assert.match(html, /http-equiv="Content-Security-Policy"/);
    assert.doesNotMatch(html, /<script[^>]+src="https?:/);
  }
});
