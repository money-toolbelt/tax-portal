// The installable app: its manifest and icons, the safe-area layout, and a
// service worker that keeps the app's own files and nothing else.

import { expect, test } from "@playwright/test";

test("the manifest names the start address and its icons load", async ({ page, request }) => {
  await page.goto("./");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await request.get(new URL(href as string, page.url()).href)).json();
  expect(manifest).toMatchObject({ start_url: "./", scope: "./", display: "standalone", short_name: "Tax" });
  for (const icon of manifest.icons as { src: string }[]) {
    expect((await request.get(new URL(icon.src, new URL(href as string, page.url())).href)).ok()).toBe(true);
  }
  const touch = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  expect((await request.get(new URL(touch as string, page.url()).href)).ok()).toBe(true);
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
});

test("the service worker keeps the shell, so the app opens offline", async ({ page, context }) => {
  await page.goto("./");
  await expect(page.getByTestId("headline")).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  const cached = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const key of await caches.keys()) {
      const cache = await caches.open(key);
      for (const r of await cache.keys()) urls.push(r.url);
    }
    return urls;
  });
  const scope = new URL("./", page.url()).href;
  expect(cached.length).toBeGreaterThan(5);
  for (const url of cached) expect(url.startsWith(scope), url).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId("headline")).toHaveText("Refund of about $3,340");
  await context.setOffline(false);
});
