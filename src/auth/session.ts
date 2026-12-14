// The sign-in's state, kept in the browser:
//
// - the token and when it ends, in sessionStorage (this tab, until it closes);
// - the account last used (the login hint), in localStorage, so a later visit
//   can sign in again quietly (prompt=none) without asking which account;
// - the sign-in under way (its state and the address to come back to), in
//   sessionStorage, so the answer can be checked against it.
//
// Everything here takes its stores and clock as arguments, so it is tested
// without a browser.

import { answerIn, signInUrl } from "./google";

export const KEYS = {
  token: "tax-portal.token",
  asked: "tax-portal.asked",
  quiet: "tax-portal.quiet",
  hint: "tax-portal.account",
} as const;

/** A quiet sign-in that came back empty is not tried again for this long. */
export const QUIET_AGAIN_MS = 5 * 60_000;
/** A token is dropped this long before Google says it ends. */
export const EARLY_MS = 60_000;

export interface Stores {
  session: Storage;
  local: Storage;
}

export interface Kept {
  token: string;
  until: number;
}

interface Asked {
  state: string;
  hash: string;
  quiet: boolean;
}

function read<T>(store: Storage, key: string): T | null {
  try {
    return JSON.parse(store.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}

function keep(store: Storage, key: string, value: unknown): void {
  try {
    if (value === null) store.removeItem(key);
    else store.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is off: the sign-in lasts this page only.
  }
}

/** A fresh random state: 128 bits, hex. */
export function newState(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The token kept in this tab, while it lasts. */
export function keptToken(s: Stores, now: number): Kept | null {
  const k = read<Kept>(s.session, KEYS.token);
  if (!k || typeof k.token !== "string" || typeof k.until !== "number") return null;
  if (k.until <= now) {
    keep(s.session, KEYS.token, null);
    return null;
  }
  return k;
}

export function hint(s: Stores): string | null {
  const h = read<string>(s.local, KEYS.hint);
  return typeof h === "string" && h ? h : null;
}

export function rememberAccount(s: Stores, email: string | null): void {
  keep(s.local, KEYS.hint, email || null);
}

/** Start a sign-in: record what was asked, and return the address to go to. */
export function begin(
  s: Stores,
  req: { clientId: string; redirect: string; hash: string; quiet?: boolean; hint?: string | null; now: number; state?: string },
): string {
  const state = req.state ?? newState();
  const quiet = req.quiet ?? false;
  keep(s.session, KEYS.asked, { state, hash: req.hash, quiet } satisfies Asked);
  if (quiet) keep(s.session, KEYS.quiet, req.now);
  return signInUrl({ clientId: req.clientId, redirect: req.redirect, state, hint: req.hint, quiet });
}

/** Whether to try a quiet sign-in now: someone signed in here before, and no quiet try came back empty lately. */
export function shouldTryQuiet(s: Stores, now: number): boolean {
  if (!hint(s)) return false;
  const last = read<number>(s.session, KEYS.quiet);
  return typeof last !== "number" || now - last >= QUIET_AGAIN_MS;
}

export type Taken =
  | { kind: "token"; kept: Kept; back: string }
  /** No token. `words` is what to say; "" when nothing needs saying (a quiet try). */
  | { kind: "refused"; words: string; back: string };

/**
 * Take Google's answer out of a fragment. Returns null when the fragment holds
 * none. `back` is the fragment the page had before it left for Google.
 */
export function take(s: Stores, hash: string, now: number): Taken | null {
  const a = answerIn(hash);
  if (!a) return null;
  const asked = read<Asked>(s.session, KEYS.asked);
  keep(s.session, KEYS.asked, null);
  if (!asked || asked.state !== a.state) {
    return { kind: "refused", words: "That sign-in was not started here. Sign in again.", back: "" };
  }
  const back = asked.hash;
  if (a.error) {
    const words = asked.quiet
      ? ""
      : a.error === "access_denied"
        ? "You did not allow it, so there is nothing to show from your Drive."
        : `Google did not sign you in (${a.error}).`;
    return { kind: "refused", words, back };
  }
  if (!a.token || !a.allowed) {
    return { kind: "refused", words: "Google did not give this page access to its Drive files. Sign in again and allow it.", back };
  }
  if (a.seconds * 1000 <= EARLY_MS) {
    return { kind: "refused", words: "Google gave a sign-in that had already ended. Sign in again.", back };
  }
  const kept = { token: a.token, until: now + a.seconds * 1000 - EARLY_MS };
  keep(s.session, KEYS.token, kept);
  keep(s.session, KEYS.quiet, null);
  return { kind: "token", kept, back };
}

/** Google no longer takes the token (a 401): forget it, keep the account. */
export function ended(s: Stores): void {
  keep(s.session, KEYS.token, null);
}

/** Sign out: forget the token and the account. */
export function signOut(s: Stores): void {
  for (const k of [KEYS.token, KEYS.asked, KEYS.quiet]) keep(s.session, k, null);
  keep(s.local, KEYS.hint, null);
}
