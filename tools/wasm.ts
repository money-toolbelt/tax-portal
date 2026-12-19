// `import b64 from "x.wasm?base64"`: a WebAssembly module's bytes as a base64
// string inside the JavaScript chunk. The page's policy allows no fetch of the
// site's own files, so the engine cannot be loaded from a .wasm URL.

import { readFileSync } from "node:fs";
import type { Plugin } from "vite";

const SUFFIX = "?base64";

// wasm-bindgen's glue falls back to fetching its .wasm beside itself, which
// makes the bundler emit the module a second time as a file nobody loads.
// The page always passes the bytes, so the fallback becomes an error.
const FALLBACK = /new URL\((['"])([\w-]+_bg\.wasm)\1,\s*import\.meta\.url\)/g;

export function wasmBase64(): Plugin {
  return {
    name: "tax-portal-wasm-base64",
    enforce: "pre",
    transform(code, id) {
      if (!/tax_wasm\.js$/.test(id) || !FALLBACK.test(code)) return null;
      FALLBACK.lastIndex = 0;
      return code.replace(FALLBACK, (_m, _q, file: string) => `(() => { throw new Error("pass ${file}'s bytes to init"); })()`);
    },
    load(id) {
      if (!id.endsWith(`.wasm${SUFFIX}`)) return null;
      const file = id.slice(0, -SUFFIX.length);
      this.addWatchFile(file);
      return `export default ${JSON.stringify(readFileSync(file).toString("base64"))};`;
    },
  };
}
