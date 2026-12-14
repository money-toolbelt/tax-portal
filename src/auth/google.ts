// Google sign-in as a plain OAuth 2.0 redirect (the implicit flow): no Google
// script runs in this page. The answer comes back in the address's fragment.
// `drive.file` lets the page see only files this app's Cloud project made.

export const SIGN_IN = "https://accounts.google.com/o/oauth2/v2/auth";
export const SCOPE = "https://www.googleapis.com/auth/drive.file";
export const CLIENT_ID = /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/;

/** The client ID the build wrote into the page, or "" when sign-in is not set up. */
export function clientIdIn(doc: Pick<Document, "querySelector">): string {
  const id = doc.querySelector<HTMLMetaElement>('meta[name="google-client"]')?.content.trim() ?? "";
  return CLIENT_ID.test(id) ? id : "";
}

/** Where Google sends the person back: the site's own address (its base). */
export function redirectUri(origin: string, base: string): string {
  return new URL(base, origin).href;
}

export interface SignInRequest {
  clientId: string;
  redirect: string;
  state: string;
  hint?: string | null;
  /** Come straight back, signed in or not, showing nothing. */
  quiet?: boolean;
}

/** The address to sign in at. */
export function signInUrl({ clientId, redirect, state, hint, quiet = false }: SignInRequest): string {
  const q = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirect,
    response_type: "token",
    scope: SCOPE,
    state,
    include_granted_scopes: "false",
  });
  if (hint) q.set("login_hint", hint);
  if (quiet) q.set("prompt", "none");
  else if (!hint) q.set("prompt", "select_account");
  return `${SIGN_IN}?${q}`;
}

export interface Answer {
  state: string;
  token: string | null;
  seconds: number;
  /** Google granted drive.file. */
  allowed: boolean;
  error: string | null;
}

/** Google's answer in the fragment, or null when the fragment holds none. */
export function answerIn(hash: string): Answer | null {
  const q = new URLSearchParams(hash.replace(/^#/, ""));
  const state = q.get("state");
  if (state === null || !(q.has("access_token") || q.has("error"))) return null;
  const seconds = Number(q.get("expires_in"));
  return {
    state,
    token: q.get("access_token") || null,
    seconds: Number.isFinite(seconds) && seconds > 0 ? seconds : 0,
    allowed: (q.get("scope") ?? "").split(" ").includes(SCOPE),
    error: q.get("error"),
  };
}
