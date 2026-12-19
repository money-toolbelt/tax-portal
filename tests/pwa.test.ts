// The service worker tools/pwa.ts writes, run against a fake of the worker's
// world: what it keeps, and what it leaves alone.
import { describe, expect, test } from "vitest";
import { CACHE_PREFIX, serviceWorker, withdrawalWorker } from "../tools/pwa";

type Handler = (event: { request: Request; respondWith: (r: Promise<Response>) => void; waitUntil: (p: Promise<unknown>) => void }) => void;

function load(paths: string[]) {
  const handlers: Record<string, Handler> = {};
  const self = {
    registration: { scope: "https://example.test/tax-portal/" },
    addEventListener: (type: string, h: Handler) => (handlers[type] = h),
    clients: { claim: async () => {} },
  };
  const caches = { open: async () => ({ match: async () => undefined }), keys: async () => [] };
  new Function("self", "caches", "fetch", serviceWorker(paths, "abc"))(self, caches, () => Promise.reject(new Error("offline")));
  return (url: string, init: RequestInit & { mode?: RequestMode } = {}) => {
    let answered = false;
    const { mode, ...rest } = init;
    const request = new Request(url, rest);
    if (mode) Object.defineProperty(request, "mode", { value: mode });
    handlers.fetch?.({ request, respondWith: (p) => { answered = true; p.catch(() => {}); }, waitUntil: () => {} });
    return answered;
  };
}

describe("the service worker", () => {
  const answers = load(["./", "assets/app-1.js", "privacy.html"]);

  test("answers the shell's files and the app's pages", () => {
    expect(answers("https://example.test/tax-portal/assets/app-1.js")).toBe(true);
    expect(answers("https://example.test/tax-portal/", { mode: "navigate" })).toBe(true);
  });

  test("leaves Google, Drive and everything outside the shell alone", () => {
    expect(answers("https://www.googleapis.com/drive/v3/files?q=x")).toBe(false);
    expect(answers("https://accounts.google.com/o/oauth2/v2/auth?x=1", { mode: "navigate" })).toBe(false);
    expect(answers("https://example.test/tax-portal/assets/unknown.js")).toBe(false);
    expect(answers("https://example.test/other-site/")).toBe(false);
    expect(answers("https://example.test/tax-portal/assets/app-1.js", { method: "POST", body: "x" })).toBe(false);
    expect(answers("https://example.test/tax-portal/assets/app-1.js", { headers: { Authorization: "Bearer t" } })).toBe(false);
  });

  test("its caches are named for the build", () => {
    expect(serviceWorker([], "abc")).toContain(JSON.stringify(`${CACHE_PREFIX}abc`));
  });
});

describe("the withdrawal worker", () => {
  test("deletes only this app's caches, then unregisters itself", async () => {
    const handlers: Record<string, (e: { waitUntil: (p: Promise<unknown>) => void }) => void> = {};
    const deleted: string[] = [];
    let unregistered = false;
    let skipped = false;
    const self = {
      addEventListener: (type: string, h: (typeof handlers)[string]) => (handlers[type] = h),
      skipWaiting: () => (skipped = true),
      registration: { unregister: async () => (unregistered = true) },
    };
    const caches = {
      keys: async () => [`${CACHE_PREFIX}abc`, `${CACHE_PREFIX}def`, "another-app-on-this-origin"],
      delete: async (k: string) => deleted.push(k),
    };
    new Function("self", "caches", withdrawalWorker())(self, caches);
    handlers.install?.({ waitUntil: () => {} });
    let done: Promise<unknown> = Promise.resolve();
    handlers.activate?.({ waitUntil: (p) => (done = p) });
    await done;
    expect(skipped).toBe(true);
    expect(deleted).toEqual([`${CACHE_PREFIX}abc`, `${CACHE_PREFIX}def`]);
    expect(unregistered).toBe(true);
  });
});
