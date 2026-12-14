// tax-wasm, built by scripts/engine.sh from the commit in engine.lock. The
// module's bytes are inlined into this chunk: the page's policy lets it
// connect only to Google's API, so it cannot fetch a .wasm file.

import init, * as exports from "tax-wasm/tax_wasm.js";
import base64 from "tax-wasm/tax_wasm_bg.wasm?base64";

function decode(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function instantiate(): Promise<typeof exports> {
  await init({ module_or_path: decode(base64) });
  return exports;
}
