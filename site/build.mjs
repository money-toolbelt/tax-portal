// Build the site into an empty or missing folder: copy site/, and write the
// Google web client ID into index.html. No packages and no network.
//
//   GOOGLE_WEB_CLIENT_ID=… node site/build.mjs <folder>
//
// The client ID is the site's public name at Google, not a secret. Without
// one the site builds, and its sign-in says it is not set up.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2];
const id = (process.env.GOOGLE_WEB_CLIENT_ID || "").trim();
const stop = (why) => {
  console.error(`site: ${why}`);
  process.exit(1);
};

if (!out) stop("name the folder to build into");
if (existsSync(out) && readdirSync(out).length) stop(`${out} is not empty`);
if (id && !/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(id)) stop("GOOGLE_WEB_CLIENT_ID is not a Google client ID");

mkdirSync(out, { recursive: true });
cpSync(here, out, { recursive: true, filter: (f) => basename(f) !== "build.mjs" });
const index = join(out, "index.html");
writeFileSync(index, readFileSync(index, "utf8").replace("{{GOOGLE_WEB_CLIENT_ID}}", id));
console.log(out);
