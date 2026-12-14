import { describe, expect, test } from "vitest";
import { SCOPE, answerIn, clientIdIn, redirectUri, signInUrl } from "../src/auth/google";
import {
  EARLY_MS,
  KEYS,
  QUIET_AGAIN_MS,
  begin,
  ended,
  hint,
  keptToken,
  newState,
  rememberAccount,
  shouldTryQuiet,
  signOut,
  take,
  type Stores,
} from "../src/auth/session";
import { MemoryStorage } from "./memory-storage";

const ID = "123456789012-abcdefghijklmnop.apps.googleusercontent.com";
const REDIRECT = "https://money-toolbelt.github.io/tax-portal/";
const T0 = Date.UTC(2026, 11, 14, 12, 0, 0);
const stores = (): Stores => ({ session: new MemoryStorage(), local: new MemoryStorage() });
const answer = (p: Record<string, string>) => `#${new URLSearchParams(p)}`;

describe("the sign-in address", () => {
  test("asks for drive.file only, a token, the state, and comes back to the site", () => {
    const u = new URL(signInUrl({ clientId: ID, redirect: REDIRECT, state: "s1" }));
    expect(u.origin + u.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(u.searchParams.get("client_id")).toBe(ID);
    expect(u.searchParams.get("redirect_uri")).toBe(REDIRECT);
    expect(u.searchParams.get("response_type")).toBe("token");
    expect(u.searchParams.get("scope")).toBe("https://www.googleapis.com/auth/drive.file");
    expect(u.searchParams.get("state")).toBe("s1");
    expect(u.searchParams.get("prompt")).toBe("select_account");
    expect(u.searchParams.has("login_hint")).toBe(false);
  });
  test("a quiet sign-in uses prompt=none and the hint", () => {
    const u = new URL(signInUrl({ clientId: ID, redirect: REDIRECT, state: "s", hint: "pat@example.com", quiet: true }));
    expect(u.searchParams.get("prompt")).toBe("none");
    expect(u.searchParams.get("login_hint")).toBe("pat@example.com");
  });
  test("with a hint and not quiet, Google is not told to ask which account", () => {
    const u = new URL(signInUrl({ clientId: ID, redirect: REDIRECT, state: "s", hint: "pat@example.com" }));
    expect(u.searchParams.has("prompt")).toBe(false);
  });
  test("the redirect is the site's own address, with its trailing slash", () => {
    expect(redirectUri("https://money-toolbelt.github.io", "/tax-portal/")).toBe(REDIRECT);
    expect(redirectUri("http://localhost:5173", "/")).toBe("http://localhost:5173/");
  });
});

describe("the client ID in the page", () => {
  const doc = (content: string | null) =>
    ({
      querySelector: () => (content === null ? null : { content }),
    }) as unknown as Document;
  test("a valid ID is read", () => expect(clientIdIn(doc(ID))).toBe(ID));
  test.each([null, "", "{{GOOGLE_WEB_CLIENT_ID}}", "nonsense"])("%s means sign-in is not set up", (c) => {
    expect(clientIdIn(doc(c))).toBe("");
  });
});

describe("reading the fragment", () => {
  test("a token answer", () => {
    expect(answerIn(answer({ state: "s", access_token: "tok", expires_in: "3599", scope: SCOPE, token_type: "Bearer" }))).toEqual({
      state: "s",
      token: "tok",
      seconds: 3599,
      allowed: true,
      error: null,
    });
  });
  test("an error answer", () => {
    expect(answerIn(answer({ state: "s", error: "access_denied" }))).toMatchObject({ token: null, error: "access_denied" });
  });
  test("a scope list that lacks drive.file is not allowed", () => {
    expect(answerIn(answer({ state: "s", access_token: "t", expires_in: "60", scope: "email" }))?.allowed).toBe(false);
  });
  test.each(["", "#", "#/estimate", "#access_token=t", "#state=s"])("%s is not an answer", (h) => {
    expect(answerIn(h)).toBeNull();
  });
  test("a nonsense expiry reads as zero", () => {
    expect(answerIn(answer({ state: "s", access_token: "t", expires_in: "soon", scope: SCOPE }))?.seconds).toBe(0);
  });
});

describe("the sign-in round trip", () => {
  const go = (s: Stores, extra: Partial<Parameters<typeof begin>[1]> = {}) =>
    begin(s, { clientId: ID, redirect: REDIRECT, hash: "#/params", now: T0, state: "abc", ...extra });

  test("a matching answer keeps the token, ending a minute early, and returns the old fragment", () => {
    const s = stores();
    go(s);
    const t = take(s, answer({ state: "abc", access_token: "tok", expires_in: "3600", scope: SCOPE }), T0);
    expect(t).toEqual({ kind: "token", kept: { token: "tok", until: T0 + 3600_000 - EARLY_MS }, back: "#/params" });
    expect(keptToken(s, T0 + 1000)?.token).toBe("tok");
    expect(s.session.getItem(KEYS.asked)).toBeNull();
  });

  test("a state that does not match is refused, and nothing is kept", () => {
    const s = stores();
    go(s);
    const t = take(s, answer({ state: "other", access_token: "tok", expires_in: "3600", scope: SCOPE }), T0);
    expect(t).toMatchObject({ kind: "refused", words: expect.stringMatching(/not started here/), back: "" });
    expect(keptToken(s, T0)).toBeNull();
  });

  test("an answer with no sign-in under way is refused", () => {
    const s = stores();
    expect(take(s, answer({ state: "abc", access_token: "tok", expires_in: "3600", scope: SCOPE }), T0)?.kind).toBe("refused");
  });

  test("the same answer cannot be taken twice", () => {
    const s = stores();
    go(s);
    const h = answer({ state: "abc", access_token: "tok", expires_in: "3600", scope: SCOPE });
    expect(take(s, h, T0)?.kind).toBe("token");
    expect(take(s, h, T0)?.kind).toBe("refused");
  });

  test("access_denied says so", () => {
    const s = stores();
    go(s);
    expect(take(s, answer({ state: "abc", error: "access_denied" }), T0)).toMatchObject({
      kind: "refused",
      words: expect.stringMatching(/did not allow/),
    });
  });

  test("a quiet try that comes back with an error says nothing", () => {
    const s = stores();
    go(s, { quiet: true });
    expect(take(s, answer({ state: "abc", error: "interaction_required" }), T0)).toEqual({ kind: "refused", words: "", back: "#/params" });
  });

  test("a token without drive.file is refused", () => {
    const s = stores();
    go(s);
    expect(take(s, answer({ state: "abc", access_token: "tok", expires_in: "3600", scope: "email" }), T0)?.kind).toBe("refused");
  });

  test("a token that ends within the early margin is refused", () => {
    const s = stores();
    go(s);
    expect(take(s, answer({ state: "abc", access_token: "tok", expires_in: "30", scope: SCOPE }), T0)?.kind).toBe("refused");
  });

  test("states are random, 32 hex digits", () => {
    expect(newState()).toMatch(/^[0-9a-f]{32}$/);
    expect(newState()).not.toBe(newState());
  });
});

describe("expiry, quiet re-sign-in and sign-out", () => {
  const signedIn = () => {
    const s = stores();
    begin(s, { clientId: ID, redirect: REDIRECT, hash: "", now: T0, state: "x" });
    take(s, answer({ state: "x", access_token: "tok", expires_in: "3600", scope: SCOPE }), T0);
    rememberAccount(s, "pat@example.com");
    return s;
  };

  test("the token is gone once it ends", () => {
    const s = signedIn();
    const until = T0 + 3600_000 - EARLY_MS;
    expect(keptToken(s, until - 1)?.token).toBe("tok");
    expect(keptToken(s, until)).toBeNull();
    expect(s.session.getItem(KEYS.token)).toBeNull();
  });

  test("a kept token that is not the right shape is ignored", () => {
    const s = stores();
    s.session.setItem(KEYS.token, '{"token": 5}');
    expect(keptToken(s, T0)).toBeNull();
    s.session.setItem(KEYS.token, "not json");
    expect(keptToken(s, T0)).toBeNull();
  });

  test("a quiet try needs a hint, and is not repeated within five minutes", () => {
    const s = stores();
    expect(shouldTryQuiet(s, T0)).toBe(false);
    rememberAccount(s, "pat@example.com");
    expect(shouldTryQuiet(s, T0)).toBe(true);
    begin(s, { clientId: ID, redirect: REDIRECT, hash: "", now: T0, quiet: true, hint: hint(s) });
    expect(shouldTryQuiet(s, T0 + QUIET_AGAIN_MS - 1)).toBe(false);
    expect(shouldTryQuiet(s, T0 + QUIET_AGAIN_MS)).toBe(true);
  });

  test("a 401 forgets the token but keeps the account", () => {
    const s = signedIn();
    ended(s);
    expect(keptToken(s, T0)).toBeNull();
    expect(hint(s)).toBe("pat@example.com");
  });

  test("sign-out forgets the token and the account", () => {
    const s = signedIn();
    signOut(s);
    expect(keptToken(s, T0)).toBeNull();
    expect(hint(s)).toBeNull();
    expect(shouldTryQuiet(s, T0)).toBe(false);
  });

  test("storage that refuses writes does not throw", () => {
    const s: Stores = { session: new MemoryStorage(true), local: new MemoryStorage(true) };
    expect(() => begin(s, { clientId: ID, redirect: REDIRECT, hash: "", now: T0 })).not.toThrow();
    expect(() => rememberAccount(s, "pat@example.com")).not.toThrow();
  });
});
