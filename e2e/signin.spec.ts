// Google sign-in as a full-page redirect: the page leaves for Google, comes
// back to its start address with the token in the fragment, keeps the token
// in sessionStorage, reads Drive with it, and keeps it across a reload. The
// service worker never stores it or anything Drive sent.

import { expect, test } from "@playwright/test";
import { CLIENT_ID } from "../playwright.config";
import { expectPhoneRules } from "./checks";
import { TOKEN, backTo, fakeGoogle } from "./google";

// Playwright's WebKit does not route requests made by a page its service
// worker controls, so Drive could not be answered here; these tests run
// without the worker, and the last one runs the same sign-in with it, in
// Chromium.
test.use({ serviceWorkers: "block" });

test("the redirect comes back to the start address, signed in, on the screen it left", async ({ page, context }) => {
  const google = await fakeGoogle(context);
  await page.goto("./#/payments");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page.getByRole("button", { name: "Account: pat.example@example.com" })).toBeVisible();
  // It went to Google's own page, asking for drive.file only, to come back here.
  expect(google.signIns).toHaveLength(1);
  const asked = google.signIns[0] as URL;
  expect(asked.searchParams.get("client_id")).toBe(CLIENT_ID);
  expect(asked.searchParams.get("redirect_uri")).toBe(new URL("./", page.url()).href.replace(/#.*$/, ""));
  expect(asked.searchParams.get("response_type")).toBe("token");
  expect(asked.searchParams.get("scope")).toBe("https://www.googleapis.com/auth/drive.file");

  // Back on the screen it left, with the token out of the address.
  const url = new URL(page.url());
  expect(url.pathname).toBe("/tax-portal/");
  expect(url.hash).toBe("#/payments");
  await expect(page.getByRole("navigation", { name: "Tabs" }).getByRole("link", { name: "Payments" })).toHaveAttribute("aria-current", "page");
  await page.goto("./#/sources");
  await expect(page.getByRole("dialog", { name: "Sources" }).getByText("Your data root in Google Drive")).toBeVisible();
  const kept = await page.evaluate(() => sessionStorage.getItem("tax-portal.token"));
  expect(kept).toContain(TOKEN);
  expect(google.drive.length).toBeGreaterThan(0);
  expect(google.drive.every((d) => d.bearer)).toBe(true);
  await expectPhoneRules(page);

  // A reload keeps the sign-in: the token is in this tab's sessionStorage.
  const signIns = google.signIns.length;
  await page.reload();
  await expect(page.getByRole("button", { name: "Account: pat.example@example.com" })).toBeVisible();
  expect(google.signIns.length).toBe(signIns);

});

test("signing out forgets the token and goes back to the demo", async ({ page, context }) => {
  await fakeGoogle(context);
  await page.goto("./");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "Account: pat.example@example.com" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText("Sample data")).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("tax-portal.token"))).toBeNull();
});

test("when Google refuses, the page says so and stays on the demo", async ({ page, context }) => {
  await context.route("https://accounts.google.com/**", async (route) => {
    const url = new URL(route.request().url());
    const answer = new URLSearchParams({ error: "access_denied", state: url.searchParams.get("state") as string });
    await route.fulfill(backTo(`${url.searchParams.get("redirect_uri")}#${answer}`));
  });
  await page.goto("./");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText(/You did not allow it/);
  await expect(page.getByText("Sample data")).toBeVisible();
  await expectPhoneRules(page);
});

test.describe("with the service worker running", () => {
  test.use({ serviceWorkers: "allow" });
  test("sign-in works the same, and nothing the worker keeps came from Google or holds the token", async ({ page, context, browserName }) => {
    test.skip(browserName === "webkit", "Playwright's WebKit does not route a controlled page's requests");
    await page.goto("./");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await fakeGoogle(context);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("button", { name: "Account: pat.example@example.com" })).toBeVisible();
    expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    // Nothing the service worker keeps came from Google or holds the token.
    await page.evaluate(() => navigator.serviceWorker.ready);
    const cached = await page.evaluate(async () => {
      const out: { url: string; body: string }[] = [];
      for (const key of await caches.keys()) {
        const cache = await caches.open(key);
        for (const r of await cache.keys()) out.push({ url: r.url, body: await (await cache.match(r))!.text() });
      }
      return out;
    });
    for (const c of cached) {
      expect(c.url.startsWith(new URL("./", page.url()).href.replace(/#.*$/, "")), c.url).toBe(true);
      expect(c.body.includes(TOKEN), c.url).toBe(false);
    }
  });
});

test("signed in, the documents link to Drive, and an index made with other entities says it may be out of date", async ({ page, context }) => {
  await fakeGoogle(context);
  await page.goto("./");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("button", { name: "Account: pat.example@example.com" })).toBeVisible();
  await page.goto("./#/documents");
  const sheet = page.getByRole("dialog", { name: "Documents" });
  await expect(sheet.getByText("Tax Docs, linked in Google Drive")).toBeVisible();
  // The fake data root's index was attributed with another entities.json.
  await expect(sheet.getByText("This list may be out of date.")).toBeVisible();
  await expect(sheet.locator("[data-reason]")).toHaveAttribute("data-reason", "entities_changed");
  await expect(sheet.getByText("taxc docs index").first()).toBeVisible();
  const link = sheet.getByRole("link", { name: /W-2 Example Employer\.pdf/ });
  await expect(link).toHaveAttribute("href", "https://drive.google.com/open?id=1demoDocW2000000000000000000000a");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  await expectPhoneRules(page);
});
