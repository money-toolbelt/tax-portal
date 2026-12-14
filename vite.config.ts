import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { site } from "./tools/site.ts";

// Served from https://money-toolbelt.github.io/tax-portal/, and from the root
// of http://localhost:<port>/ in development: each is the sign-in's redirect.
export default defineConfig(({ command }) => ({
  base: command === "build" ? "/tax-portal/" : "/",
  plugins: [react(), site()],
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
