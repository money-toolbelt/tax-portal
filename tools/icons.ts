// The installed app's icons, drawn from the same mark as src/shell/Logo.tsx
// and rendered to PNG with Playwright's Chromium. Run `npm run icons` after
// changing the drawing; the PNGs are committed in public/icons/.
//
// - icon.svg: the browser tab's icon;
// - icon-192.png, icon-512.png: the rounded tile, "any" purpose;
// - icon-maskable-512.png: full-bleed forest, the form inside the 80% safe zone;
// - apple-touch-icon.png (180): full-bleed, iOS rounds the corners itself.

import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const FORM = `
  <path d="M16 10h12.5l7.5 7.5V36a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2V12a2 2 0 0 1 2-2z" fill="#faf9f5"/>
  <path d="M28.5 10v5.5a2 2 0 0 0 2 2H36z" fill="#c86d51"/>
  <rect x="18" y="23" width="13" height="2.6" rx="1.3" fill="#2d6a4f"/>
  <rect x="18" y="29" width="8.5" height="2.6" rx="1.3" fill="#2d6a4f"/>`;

const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="#1b4332"/>${FORM}</svg>`;
// Full bleed, the form scaled to sit well inside the centre.
const square = (scale: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#1b4332"/><g transform="translate(24 24) scale(${scale}) translate(-25 -24)">${FORM}</g></svg>`;

const out = new URL("../public/icons/", import.meta.url);
writeFileSync(new URL("icon.svg", out), `${tile}\n`);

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
