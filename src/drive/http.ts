// Every request to Google Drive: the signed-in user's token, no cookies, no
// referrer, nothing cached.

export const API = "https://www.googleapis.com/drive/v3";

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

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

export async function driveGet(url: string, token: string, fetch: Fetch): Promise<Response> {
  let r: Response;
  try {
    r = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
    });
  } catch {
    throw new DriveError("Google Drive could not be reached.");
  }
  if (r.status === 401) throw new SignInEnded();
  if (!r.ok) {
    const why = await r.json().then(
      (v: { error?: { message?: string } } | null) => v?.error?.message,
      () => undefined,
    );
    throw new DriveError(`Google Drive answered ${r.status}${why ? `: ${why}` : ""}`);
  }
  return r;
}

export async function driveJson<T>(url: string, token: string, fetch: Fetch): Promise<T> {
  const r = await driveGet(url, token, fetch);
  try {
    return (await r.json()) as T;
  } catch {
    throw new DriveError("Google Drive sent an answer that is not JSON.");
  }
}
