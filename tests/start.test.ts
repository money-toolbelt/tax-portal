import { describe, expect, test } from "vitest";
import { SCOPE } from "../src/auth/google";
import { KEYS } from "../src/auth/session";
import { startAuth, type Browser } from "../src/auth/start";
import { MemoryStorage } from "./memory-storage";

const ID = "123456789012-abcdefghijklmnop.apps.googleusercontent.com";
const T0 = Date.UTC(2026, 11, 14, 12, 0, 0);

function fake(opts: { id?: string; hash?: string; now?: number } = {}) {
  const went: { how: "assign" | "replace"; url: string }[] = [];
  const replaced: string[] = [];
  const b: Browser = {
    doc: { querySelector: () => ({ content: opts.id ?? ID }) } as unknown as Document,
    stores: { session: new MemoryStorage(), local: new MemoryStorage() },
    location: {
      hash: opts.hash ?? "",
      origin: "https://money-toolbelt.github.io",
      pathname: "/tax-portal/",
      search: "",
      assign: (u: string | URL) => void went.push({ how: "assign", url: String(u) }),
      replace: (u: string | URL) => void went.push({ how: "replace", url: String(u) }),
    },
    history: { replaceState: (_d: unknown, _t: string, u?: string | URL | null) => void replaced.push(String(u)) },
    base: "/tax-portal/",
    now: () => opts.now ?? T0,
  };
  return { b, went, replaced };
}

describe("on load", () => {
  test("first visit: signed out, nothing happens", () => {
    const { b, went } = fake();
    expect(startAuth(b).initial).toEqual({ kind: "signed-out", words: "" });
    expect(went).toEqual([]);
  });

  test("no client ID: sign-in is off", () => {
    expect(startAuth(fake({ id: "" }).b).initial).toEqual({ kind: "off" });
  });

  test("signing in goes to Google with the site's own redirect and remembers the fragment", () => {
    const f = fake({ hash: "#/params" });
    const a = startAuth(f.b);
    expect(a.signIn()).toEqual({ kind: "leaving" });
    expect(f.went[0]?.how).toBe("assign");
    const u = new URL(f.went[0]?.url as string);
    expect(u.searchParams.get("redirect_uri")).toBe("https://money-toolbelt.github.io/tax-portal/");
    expect(JSON.parse(f.b.stores.session.getItem(KEYS.asked) as string)).toMatchObject({ hash: "#/params", quiet: false });
  });

  test("Google's answer is taken out of the address and the old fragment put back", () => {
    const f = fake();
    startAuth(f.b).signIn();
    const state = new URL(f.went[0]?.url as string).searchParams.get("state") as string;
    const back = fake({ hash: `#${new URLSearchParams({ state, access_token: "tok", expires_in: "3600", scope: SCOPE })}` });
    back.b.stores = f.b.stores;
    const a = startAuth(back.b);
    expect(a.initial).toMatchObject({ kind: "signed-in", token: "tok" });
    expect(back.replaced).toEqual(["/tax-portal/"]);
  });

  test("an answer with a forged state is taken out of the address and refused", () => {
    const f = fake({ hash: `#${new URLSearchParams({ state: "forged", access_token: "tok", expires_in: "3600", scope: SCOPE })}` });
    expect(startAuth(f.b).initial).toMatchObject({ kind: "signed-out", words: expect.stringMatching(/not started here/) });
    expect(f.replaced).toEqual(["/tax-portal/"]);
  });

  test("a returning visitor with no token is signed in quietly, once", () => {
    const f = fake();
    f.b.stores.local.setItem(KEYS.hint, JSON.stringify("pat@example.com"));
    expect(startAuth(f.b).initial).toEqual({ kind: "leaving" });
    expect(f.went[0]?.how).toBe("replace");
    const u = new URL(f.went[0]?.url as string);
    expect(u.searchParams.get("prompt")).toBe("none");
    expect(u.searchParams.get("login_hint")).toBe("pat@example.com");
    // The quiet try came back empty: the page does not loop.
    const state = u.searchParams.get("state") as string;
    const back = fake({ hash: `#state=${state}&error=interaction_required` });
    back.b.stores = f.b.stores;
    expect(startAuth(back.b).initial).toEqual({ kind: "signed-out", words: "" });
    const again = fake();
    again.b.stores = f.b.stores;
    expect(startAuth(again.b).initial).toEqual({ kind: "signed-out", words: "" });
    expect(again.went).toEqual([]);
  });

  test("a 401 ends the sign-in; signing out forgets the account", () => {
    const f = fake();
    f.b.stores.session.setItem(KEYS.token, JSON.stringify({ token: "tok", until: T0 + 60_000 }));
    f.b.stores.local.setItem(KEYS.hint, JSON.stringify("pat@example.com"));
    const a = startAuth(f.b);
    expect(a.initial).toMatchObject({ kind: "signed-in" });
    expect(a.ended()).toEqual({ kind: "ended" });
    expect(f.b.stores.session.getItem(KEYS.token)).toBeNull();
    expect(a.account()).toBe("pat@example.com");
    expect(a.signOut()).toEqual({ kind: "signed-out", words: "" });
    expect(a.account()).toBeNull();
  });

  test("using another account leaves the hint out", () => {
    const f = fake();
    f.b.stores.local.setItem(KEYS.hint, JSON.stringify("pat@example.com"));
    f.b.stores.session.setItem(KEYS.quiet, JSON.stringify(T0));
    startAuth(f.b).signIn({ otherAccount: true });
    const u = new URL(f.went[0]?.url as string);
    expect(u.searchParams.has("login_hint")).toBe(false);
    expect(u.searchParams.get("prompt")).toBe("select_account");
  });
});
