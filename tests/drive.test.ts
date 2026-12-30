import { describe, expect, test } from "vitest";
import { DriveError, RETRY_MS, SignInEnded, TIMEOUT_MS, type Fetch } from "../src/drive/http";
import { mapLimit } from "../src/drive/limit";
import { CONCURRENCY, NoDataRoot, ROOT_QUERY, accountEmail, findRoot, readDataRoot } from "../src/drive/root";
import { fakeDrive, fixture } from "./fake-drive";

const TOKEN = "test-token";
const ROOT = "1demoRootFolder0000000000000000a";

describe("readDataRoot", () => {
  test("finds the root, walks it, and reads every JSON file by its data-root path", async () => {
    const d = fakeDrive();
    const r = await readDataRoot(TOKEN, { fetch: d.fetch });
    expect(r.root).toEqual({ id: ROOT, name: "Tax workspace" });
    expect(Object.keys(r.files)).toEqual(["docs-index.json", "entities.json", "estimates/2026-scenario.json"]);
    expect(r.files["estimates/2026-scenario.json"]).toBe(fixture("media/1demoScenario2026000000000000a.json"));
    expect(JSON.parse(r.files["entities.json"] as string).schema).toBe("tax-entities/v1");
    expect(Object.keys(r.meta)).toEqual(["2026/notes.md", "README.md", "docs-index.json", "entities.json", "estimates/2026-scenario.json"]);
    expect(r.meta["estimates/2026-scenario.json"]).toEqual({
      id: "1demoScenario2026000000000000a",
      md5Checksum: "f0e1d2c3b4a5968778695a4b3c2d1e0f",
      size: 180,
      modifiedTime: "2026-12-01T10:00:00.000Z",
      mimeType: "application/json",
    });
    // Markdown is listed, not read.
    expect(d.requests.some((q) => q.url.pathname.endsWith("1demoReadme00000000000000000000a"))).toBe(false);
  });

  test("the root query is the documented contract", async () => {
    const d = fakeDrive();
    await findRoot({ token: TOKEN, fetch: d.fetch });
    expect(d.requests[0]?.url.searchParams.get("q")).toBe(
      "properties has { key='taxWorkspace' and value='root' } and mimeType='application/vnd.google-apps.folder' and trashed=false",
    );
    expect(ROOT_QUERY).toBe(d.requests[0]?.url.searchParams.get("q"));
  });

  test("follows nextPageToken", async () => {
    const d = fakeDrive();
    await readDataRoot(TOKEN, { fetch: d.fetch });
    const rootLists = d.requests.filter((q) => q.url.searchParams.get("q")?.startsWith(`'${ROOT}' in parents`));
    expect(rootLists.map((q) => q.url.searchParams.get("pageToken"))).toEqual([null, "page-2"]);
  });

  test("every request carries the token, no cookies, no referrer, no cache", async () => {
    const d = fakeDrive();
    await readDataRoot(TOKEN, { fetch: d.fetch });
    expect(d.requests.length).toBeGreaterThan(5);
    for (const { url, init } of d.requests) {
      expect(url.origin).toBe("https://www.googleapis.com");
      expect(init.signal).toBeInstanceOf(AbortSignal);
      expect(init).toMatchObject({
        headers: { Authorization: `Bearer ${TOKEN}` },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
      });
    }
  });

  test("no data root is its own state", async () => {
    await expect(readDataRoot(TOKEN, { fetch: fakeDrive({ root: "find-root-none.json" }).fetch })).rejects.toBeInstanceOf(NoDataRoot);
  });

  test("two data roots are refused rather than one picked", async () => {
    await expect(readDataRoot(TOKEN, { fetch: fakeDrive({ root: "find-root-two.json" }).fetch })).rejects.toThrow(/2 folders/);
  });

  test("two files with one name are refused", async () => {
    const d = fakeDrive({ lists: { [ROOT]: "list-duplicate.json" } });
    await expect(readDataRoot(TOKEN, { fetch: d.fetch })).rejects.toThrow(/both named entities\.json/);
  });

  test("a 401 anywhere is the sign-in ending", async () => {
    const d = fakeDrive({ status: [{ match: "alt=media", code: 401 }] });
    await expect(readDataRoot(TOKEN, { fetch: d.fetch })).rejects.toBeInstanceOf(SignInEnded);
  });

  test("another error names Drive's message", async () => {
    const d = fakeDrive({ status: [{ match: "1demoEstimatesFolder", code: 403 }] });
    const e = await readDataRoot(TOKEN, { fetch: d.fetch }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(DriveError);
    expect(String(e)).toMatch(/403: The user does not have sufficient permissions/);
  });

  test("a network failure is a DriveError", async () => {
    const e = await readDataRoot(TOKEN, { fetch: () => Promise.reject(new TypeError("Failed to fetch")) }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(DriveError);
    expect(String(e)).toMatch(/could not be reached/);
  });

  test("the account's address comes from about", async () => {
    expect(await accountEmail(TOKEN, { fetch: fakeDrive().fetch })).toBe("pat.example@example.com");
  });
});

describe("busy, slow and abandoned requests", () => {
  const noWait = async () => {};

  test("a 429 or 5xx is retried, then succeeds", async () => {
    let n = 0;
    const d = fakeDrive();
    const flaky: typeof d.fetch = (url, init) => (++n <= 2 ? Promise.resolve(new Response("{}", { status: n === 1 ? 429 : 503 })) : d.fetch(url, init));
    const r = await readDataRoot(TOKEN, { fetch: flaky, sleep: noWait });
    expect(Object.keys(r.files)).toHaveLength(3);
  });

  test("a 403 that says the rate limit was hit is retried like a 429", async () => {
    let n = 0;
    const d = fakeDrive();
    const limited: typeof d.fetch = (url, init) =>
      ++n === 1 ? Promise.resolve(new Response(fixture("error-403-rate.json"), { status: 403 })) : d.fetch(url, init);
    const r = await readDataRoot(TOKEN, { fetch: limited, sleep: noWait });
    expect(Object.keys(r.files)).toHaveLength(3);
  });

  test("retries are bounded: a Drive that stays busy is an error", async () => {
    let n = 0;
    const busy = () => (n++, Promise.resolve(new Response(fixture("error-403.json"), { status: 503 })));
    await expect(readDataRoot(TOKEN, { fetch: busy, sleep: noWait })).rejects.toThrow(/answered 503/);
    expect(n).toBe(1 + RETRY_MS.length);
  });

  test("a 4xx other than 429, or a 403 that is not a rate limit, is not retried", async () => {
    let n = 0;
    const d = fakeDrive({ status: [{ match: "taxWorkspace", code: 403 }] });
    const counting: typeof d.fetch = (u, i) => (n++, d.fetch(u, i));
    await expect(readDataRoot(TOKEN, { fetch: counting, sleep: noWait })).rejects.toBeInstanceOf(DriveError);
    expect(n).toBe(1);
  });

  test("a request that never answers times out as a DriveError", async () => {
    const hang: Fetch = (_u, init) =>
      new Promise((_r, reject) => init.signal?.addEventListener("abort", () => reject(init.signal?.reason)));
    const e = await readDataRoot(TOKEN, { fetch: hang, timeoutMs: 20 }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(DriveError);
    expect(String(e)).toMatch(/did not answer in time/);
    expect(TIMEOUT_MS).toBe(30_000);
  });

  test("aborting the read ends it, without turning it into a Drive error", async () => {
    const stop = new AbortController();
    const d = fakeDrive();
    const p = readDataRoot(TOKEN, { fetch: d.fetch, signal: stop.signal }).catch((e: unknown) => e);
    stop.abort(new DOMException("gone", "AbortError"));
    const e = await p;
    expect(e).not.toBeInstanceOf(DriveError);
    expect((e as DOMException).name).toBe("AbortError");
  });
});

describe("mapLimit", () => {
  test("keeps order and never runs more than n at once", async () => {
    let open = 0;
    let peak = 0;
    const out = await mapLimit([...Array(20).keys()], CONCURRENCY, async (i) => {
      open++;
      peak = Math.max(peak, open);
      await new Promise((r) => setTimeout(r, (i * 7) % 5));
      open--;
      return i * 2;
    });
    expect(out).toEqual([...Array(20).keys()].map((i) => i * 2));
    expect(peak).toBe(CONCURRENCY);
  });
  test("an empty list is fine", async () => {
    expect(await mapLimit([], 4, async () => 1)).toEqual([]);
  });
  test("the first failure rejects", async () => {
    await expect(mapLimit([1, 2, 3], 2, async (i) => (i === 2 ? Promise.reject(new Error("no")) : i))).rejects.toThrow("no");
  });
});

describe("bounded concurrency against Drive", () => {
  test("reads stay within the limit", async () => {
    const d = fakeDrive();
    await readDataRoot(TOKEN, { fetch: d.fetch });
    expect(d.peak()).toBeLessThanOrEqual(CONCURRENCY);
  });
});
