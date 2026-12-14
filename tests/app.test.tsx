// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { App } from "../src/App";
import type { Auth, AuthState } from "../src/auth/start";
import { fakeDrive } from "./fake-drive";

function auth(initial: AuthState): Auth & { endedCalls: number } {
  const a = {
    initial,
    endedCalls: 0,
    signIn: () => ({ kind: "leaving" }) as AuthState,
    signOut: () => ({ kind: "signed-out", words: "" }) as AuthState,
    ended: () => {
      a.endedCalls++;
      return { kind: "ended" } as AuthState;
    },
    account: () => null,
    rememberAccount: () => {},
  };
  return a;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the page's Drive states", () => {
  test("built without a client ID, it says sign-in is not set up", () => {
    render(<App auth={auth({ kind: "off" })} />);
    expect(screen.getByText("Sign-in is not set up")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /sign in/i })).toBeNull();
  });

  test("signed out, it offers sign-in and repeats what went wrong", () => {
    render(<App auth={auth({ kind: "signed-out", words: "You did not allow it." })} />);
    expect(screen.getByRole("button", { name: "Sign in with Google" })).toBeTruthy();
    expect(screen.getByText("You did not allow it.")).toBeTruthy();
  });

  test("signed in, it lists the data root and shows the account", async () => {
    vi.stubGlobal("fetch", fakeDrive().fetch);
    render(<App auth={auth({ kind: "signed-in", token: "t", until: Date.now() + 60_000 })} />);
    expect(await screen.findByText("estimates/2026-scenario.json")).toBeTruthy();
    expect(screen.getByText("pat.example@example.com")).toBeTruthy();
  });

  test("no data root: it says to run taxc", async () => {
    vi.stubGlobal("fetch", fakeDrive({ root: "find-root-none.json" }).fetch);
    render(<App auth={auth({ kind: "signed-in", token: "t", until: Date.now() + 60_000 })} />);
    expect(await screen.findByText("No data yet")).toBeTruthy();
    expect(screen.getByText(/Run taxc/)).toBeTruthy();
  });

  test("a failing account lookup does not stop the read", async () => {
    vi.stubGlobal("fetch", fakeDrive({ status: [{ match: "/about", code: 403 }] }).fetch);
    render(<App auth={auth({ kind: "signed-in", token: "t", until: Date.now() + 60_000 })} />);
    expect(await screen.findByText("estimates/2026-scenario.json")).toBeTruthy();
    expect(screen.getByText("Signed in")).toBeTruthy();
  });

  test("after sign-out the notice takes focus, not the page", async () => {
    vi.stubGlobal("fetch", fakeDrive().fetch);
    render(<App auth={auth({ kind: "signed-in", token: "t", until: Date.now() + 60_000 })} />);
    await screen.findByText("estimates/2026-scenario.json");
    const out = screen.getByRole("button", { name: "Sign out" });
    out.focus();
    act(() => out.click());
    expect(document.activeElement?.className).toBe("notice");
  });

  test("a 401 turns into the sign-in-ended state", async () => {
    vi.stubGlobal("fetch", fakeDrive({ status: [{ match: "/drive/v3/", code: 401 }] }).fetch);
    const a = auth({ kind: "signed-in", token: "t", until: Date.now() + 60_000 });
    render(<App auth={a} />);
    expect(await screen.findByText("Your sign-in has ended")).toBeTruthy();
    expect(a.endedCalls).toBe(1);
    expect(screen.getByRole("button", { name: "Sign in again" })).toBeTruthy();
  });
});
