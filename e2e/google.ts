// Google's side of the sign-in and Drive's API, answered inside the test
// browser: the OAuth redirect goes back to the page with an invented token,
// and Drive answers from the same invented fixtures the unit tests use.

import type { BrowserContext } from "@playwright/test";
import { fakeDrive } from "../tests/fake-drive";

export const SCOPE = "https://www.googleapis.com/auth/drive.file";
export const TOKEN = "ya29.invented-e2e-token";

export interface Google {
  /** Every sign-in request the page made, as Google saw it. */
  signIns: URL[];
  /** Every Drive request, with whether it carried the token. */
  drive: { url: string; bearer: boolean }[];
}

/**
 * Google's page, sending the browser back to the app. A real page that
 * navigates (WebKit cannot fulfil a request with a redirect status), as
 * Google's consent page does once the person has chosen.
 */
export function backTo(url: string) {
  const attr = url.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
  return {
    status: 200,
    contentType: "text/html",
    body: `<!doctype html><meta http-equiv="refresh" content="0;url=${attr}"><title>Google</title>`,
  };
}

export async function fakeGoogle(context: BrowserContext): Promise<Google> {
  const g: Google = { signIns: [], drive: [] };
  await context.route("https://accounts.google.com/**", async (route) => {
    const url = new URL(route.request().url());
    g.signIns.push(url);
    const redirect = url.searchParams.get("redirect_uri") as string;
    const answer = new URLSearchParams({
      access_token: TOKEN,
      token_type: "Bearer",
      expires_in: "3599",
      scope: SCOPE,
      state: url.searchParams.get("state") as string,
    });
    await route.fulfill(backTo(`${redirect}#${answer}`));
  });
  const drive = fakeDrive();
  await context.route("https://www.googleapis.com/**", async (route) => {
    const req = route.request();
    const cors = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "authorization",
    };
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    g.drive.push({ url: req.url(), bearer: (await req.headerValue("authorization")) === `Bearer ${TOKEN}` });
    const res = await drive.fetch(req.url(), {});
    await route.fulfill({ status: res.status, body: await res.text(), headers: { ...cors, "content-type": "application/json" } });
  });
  return g;
}
