// The page's sign-in on load, and the actions the page offers. Runs once,
// before React renders, so a redirect to Google happens before anything shows.

import { clientIdIn, redirectUri } from "./google";
import * as session from "./session";

export type AuthState =
  /** Built without a client ID: sign-in is not set up. */
  | { kind: "off" }
  | { kind: "signed-out"; words: string }
  /** On the way to Google. */
  | { kind: "leaving" }
  | { kind: "signed-in"; token: string; until: number }
  /** Google stopped taking the token (a 401). */
  | { kind: "ended" };

export interface Browser {
  doc: Pick<Document, "querySelector">;
  stores: session.Stores;
  location: Pick<Location, "hash" | "origin" | "pathname" | "search" | "assign" | "replace">;
  history: Pick<History, "replaceState">;
  base: string;
  now: () => number;
}

export function browser(): Browser {
  return {
    doc: document,
    stores: { session: sessionStorage, local: localStorage },
    location,
    history,
    base: import.meta.env.BASE_URL,
    now: Date.now,
  };
}

export interface Auth {
  initial: AuthState;
  signIn: (opts?: { otherAccount?: boolean }) => AuthState;
  signOut: () => AuthState;
  ended: () => AuthState;
  account: () => string | null;
  rememberAccount: (email: string | null) => void;
}

export function startAuth(b: Browser): Auth {
  const clientId = clientIdIn(b.doc);
  const redirect = redirectUri(b.location.origin, b.base);
  const go = (quiet: boolean, hint: string | null): AuthState => {
    const url = session.begin(b.stores, { clientId, redirect, hash: b.location.hash, quiet, hint, now: b.now() });
    if (quiet) b.location.replace(url);
    else b.location.assign(url);
    return { kind: "leaving" };
  };

  const initial = ((): AuthState => {
    // Take any answer out of the address at once, whether or not it is used.
    const taken = session.take(b.stores, b.location.hash, b.now());
    if (taken) b.history.replaceState(null, "", `${b.location.pathname}${b.location.search}${taken.back}`);
    if (!clientId) return { kind: "off" };
    if (taken?.kind === "token") return { kind: "signed-in", ...taken.kept };
    if (taken) return { kind: "signed-out", words: taken.words };
    const kept = session.keptToken(b.stores, b.now());
    if (kept) return { kind: "signed-in", ...kept };
    if (session.shouldTryQuiet(b.stores, b.now())) return go(true, session.hint(b.stores));
    return { kind: "signed-out", words: "" };
  })();

  return {
    initial,
    signIn: ({ otherAccount = false } = {}) =>
      clientId ? go(false, otherAccount ? null : session.hint(b.stores)) : { kind: "off" },
    signOut: () => {
      session.signOut(b.stores);
      return clientId ? { kind: "signed-out", words: "" } : { kind: "off" };
    },
    ended: () => {
      session.ended(b.stores);
      return { kind: "ended" };
    },
    account: () => session.hint(b.stores),
    rememberAccount: (email) => session.rememberAccount(b.stores, email),
  };
}
