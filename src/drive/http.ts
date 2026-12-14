// Every request to Google Drive: the signed-in user's token, no cookies, no
// referrer, nothing cached, a time limit, and a few retries when Drive is busy.

export const API = "https://www.googleapis.com/drive/v3";

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** One request's time limit. */
export const TIMEOUT_MS = 30_000;
/** Waits before each retry of a 429 or 5xx answer. */
export const RETRY_MS = [500, 1500];

/** The sign-in has ended, or Google no longer takes it (HTTP 401). */
export class SignInEnded extends Error {
  constructor() {
    super("Your sign-in has ended.");
    this.name = "SignInEnded";
  }
}

/** Drive could not be reached, or answered with an error. */
export class DriveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DriveError";
  }
}

export interface Call {
  token: string;
  fetch: Fetch;
  /** Ends every request of the read, e.g. when the page no longer wants it. */
  signal?: AbortSignal;
  /** How to wait between retries; tests pass one that does not. */
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  /** One request's time limit; TIMEOUT_MS unless a test says otherwise. */
  timeoutMs?: number;
}

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => (clearTimeout(t), reject(signal.reason)), { once: true });
  });

interface DriveErrorBody {
  error?: { message?: string; errors?: { reason?: string }[] };
}

/** Drive's way of saying "busy, slow down" on a 403. Other 403s are final. */
const BUSY_403 = new Set(["rateLimitExceeded", "userRateLimitExceeded", "backendError"]);

const retryable = (status: number, error: DriveErrorBody["error"]) =>
  status === 429 || status >= 500 || (status === 403 && !!error?.errors?.some((e) => BUSY_403.has(e.reason ?? "")));

export async function driveGet(url: string, call: Call): Promise<Response> {
  const sleep = call.sleep ?? wait;
  for (let attempt = 0; ; attempt++) {
    const timeout = AbortSignal.timeout(call.timeoutMs ?? TIMEOUT_MS);
    const signal = call.signal ? AbortSignal.any([call.signal, timeout]) : timeout;
    let r: Response;
    try {
      r = await call.fetch(url, {
        headers: { Authorization: `Bearer ${call.token}` },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        signal,
      });
    } catch (e) {
      if (call.signal?.aborted) throw e;
      if (timeout.aborted) throw new DriveError("Google Drive did not answer in time.");
      throw new DriveError("Google Drive could not be reached.");
    }
    if (r.status === 401) throw new SignInEnded();
    if (r.ok) return r;
    const error = await r.json().then(
      (v: DriveErrorBody | null) => v?.error,
      () => undefined,
    );
    const delay = RETRY_MS[attempt];
    if (retryable(r.status, error) && delay !== undefined) {
      await sleep(delay, call.signal);
      continue;
    }
    const why = error?.message;
    throw new DriveError(`Google Drive answered ${r.status}${why ? `: ${why}` : ""}`);
  }
}

export async function driveJson<T>(url: string, call: Call): Promise<T> {
  const r = await driveGet(url, call);
  try {
    return (await r.json()) as T;
  } catch {
    throw new DriveError("Google Drive sent an answer that is not JSON.");
  }
}
