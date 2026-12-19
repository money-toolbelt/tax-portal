import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { pwa } from "./tools/pwa.ts";
import { site } from "./tools/site.ts";
import { wasmBase64 } from "./tools/wasm.ts";

// Served from https://money-toolbelt.github.io/tax-portal/, and from the root
// of http://localhost:<port>/ in development (vite preview serves the build
// at /tax-portal/, as Pages does): each is the sign-in's redirect.
const lock = readFileSync(new URL("./engine.lock", import.meta.url), "utf8");
const engineCommit = lock.match(/^commit ([0-9a-f]{40})$/m)?.[1];
const engineRust = lock.match(/^rust (\d+\.\d+\.\d+)$/m)?.[1];
if (!engineCommit || !engineRust) throw new Error("engine.lock names no commit or no Rust version");

export default defineConfig(({ command, isPreview }) => ({
  base: command === "build" || isPreview ? "/tax-portal/" : "/",
  plugins: [react(), site(), wasmBase64(), pwa()],
  define: { __ENGINE_COMMIT__: JSON.stringify(engineCommit), __ENGINE_RUST__: JSON.stringify(engineRust) },
  resolve: {
    // tax-wasm, built by scripts/engine.sh from the commit in engine.lock.
    alias: { "tax-wasm": fileURLToPath(new URL("./target/engine/pkg", import.meta.url)) },
  },
  build: {
    outDir: "target/site",
    emptyOutDir: true,
    // No inline scripts: the policy allows none.
    modulePreload: { polyfill: false },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}", "tests/**/*.test.{ts,tsx}"],
  },
}));
