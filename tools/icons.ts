// The installed app's icons, drawn from the same mark as src/shell/Logo.tsx
// (a rising line on an ink square) and rendered to PNG with Playwright's
// Chromium. Run `npm run icons` after changing the drawing; the PNGs are
// committed in public/icons/.
//
// - icon.svg: the browser tab's icon, inverted in a dark browser;
// - icon-192.png, icon-512.png: the rounded tile, "any" purpose;
// - icon-maskable-512.png: full bleed, the line inside the 80% safe zone;
// - apple-touch-icon.png (180): full bleed, iOS rounds the corners itself.

import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { MARK_PATH } from "../src/shell/mark.ts";

const INK = "#0a0a0a";
const PAPER = "#ffffff";
const line = (colour: string) =>
  `<path d="${MARK_PATH}" fill="none" stroke="${colour}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`;

const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="${INK}"/>${line(PAPER)}</svg>`;
// The tab icon follows the browser's theme.
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><style>rect{fill:${INK}}path{stroke:${PAPER}}@media (prefers-color-scheme:dark){rect{fill:${PAPER}}path{stroke:${INK}}}</style><rect width="48" height="48" rx="12"/><path d="${MARK_PATH}" fill="none" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// Full bleed, the line scaled to sit well inside the centre.
const square = (scale: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="${INK}"/><g transform="translate(24 24) scale(${scale}) translate(-25 -25.5)">${line(PAPER)}</g></svg>`;

const out = new URL("../public/icons/", import.meta.url);
writeFileSync(new URL("icon.svg", out), `${favicon}\n`);

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, svg, size] of [
  ["icon-192.png", tile, 192],
  ["icon-512.png", tile, 512],
  ["icon-maskable-512.png", square(0.72), 512],
  ["apple-touch-icon.png", square(0.85), 180],
] as const) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
  );
  writeFileSync(new URL(name, out), await page.locator("svg").screenshot({ omitBackground: true }));
}
await browser.close();
