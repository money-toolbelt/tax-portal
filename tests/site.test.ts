import { describe, expect, test } from "vitest";
import { CSP, clientIdFrom, fillPage } from "../tools/site";

const ID = "123456789012-abcdefghijklmnop.apps.googleusercontent.com";

describe("client ID", () => {
  test("unset is allowed: the site builds without sign-in", () => {
    expect(clientIdFrom({})).toBe("");
    expect(clientIdFrom({ GOOGLE_WEB_CLIENT_ID: "  " })).toBe("");
  });
  test("a Google web client ID is taken, trimmed", () => {
    expect(clientIdFrom({ GOOGLE_WEB_CLIENT_ID: ` ${ID}\n` })).toBe(ID);
  });
  test.each(["not-an-id", `${ID}.evil.example`, `"${ID}"`, "123-ABC.apps.googleusercontent.com"])(
    "%s is refused",
    (v) => {
      expect(() => clientIdFrom({ GOOGLE_WEB_CLIENT_ID: v })).toThrow(/not a Google web client ID/);
    },
  );
});

describe("the page", () => {
  test("placeholders are filled and escaped", () => {
    const html = fillPage('<meta content="{{CSP}}"><meta content="{{GOOGLE_WEB_CLIENT_ID}}">', {
      csp: CSP,
      clientId: ID,
    });
    expect(html).toContain(`content="${ID}"`);
    expect(html).not.toContain("{{");
  });
  test("a page missing a placeholder is an error, not a page without a policy", () => {
    expect(() => fillPage("<html></html>", { csp: CSP, clientId: "" })).toThrow(/\{\{CSP\}\}/);
  });
  test("the policy is the strict one", () => {
    expect(CSP).toBe(
      "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src https://www.googleapis.com; style-src 'self'; img-src 'self' data:; font-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'",
    );
  });
});
