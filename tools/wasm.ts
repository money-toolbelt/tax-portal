// `import b64 from "x.wasm?base64"`: a WebAssembly module's bytes as a base64
// string inside the JavaScript chunk. The page's policy allows no fetch of the
// site's own files, so the engine cannot be loaded from a .wasm URL.

import { readFileSync } from "node:fs";
import type { Plugin } from "vite";

const SUFFIX = "?base64";

export function wasmBase64(): Plugin {
  return {
    name: "tax-portal-wasm-base64",
    enforce: "pre",
    load(id) {
      if (!id.endsWith(`.wasm${SUFFIX}`)) return null;
      const file = id.slice(0, -SUFFIX.length);
      this.addWatchFile(file);
      return `export default ${JSON.stringify(readFileSync(file).toString("base64"))};`;
    },
  };
}
