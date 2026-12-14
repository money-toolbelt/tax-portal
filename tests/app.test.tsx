// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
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
  location.hash = "";
  vi.unstubAllGlobals();
});

describe("the page's Drive states", () => {
  test("built without a client ID, it says sign-in is not set up", async () => {
    render(<App auth={auth({ kind: "off" })} />);
    fireEvent.click(screen.getByRole("button", { name: "Your Drive" }));
    expect(await screen.findByText("Sign-in is not set up")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /sign in/i })).toBeNull();
  });

  test("signed out, it offers sign-in and repeats what went wrong", async () => {
    render(<App auth={auth({ kind: "signed-out", words: "You did not allow it." })} />);
    fireEvent.click(screen.getByRole("button", { name: "Your Drive" }));
    expect(await screen.findByRole("button", { name: "Sign in with Google" })).toBeTruthy();
    expect(screen.getByText("You did not allow it.")).toBeTruthy();
  });

  test("signed in, it lists the data root and shows the account", async () => {
    vi.stubGlobal("fetch", fakeDrive().fetch);
    render(<App auth={auth({ kind: "signed-in", token: "t", until: Date.now() + 60_000 })} />);
    expect(await screen.findByText("Scenario inputs, 2026")).toBeTruthy();
    expect(screen.getByText("pat.example@example.com")).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Files" }));
    expect(await screen.findByText("estimates/2026-scenario.json")).toBeTruthy();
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
    expect(await screen.findByText("Scenario inputs, 2026")).toBeTruthy();
    expect(screen.getByText("Signed in")).toBeTruthy();
  });

  test("after sign-out the notice takes focus, not the page", async () => {
    vi.stubGlobal("fetch", fakeDrive().fetch);
    render(<App auth={auth({ kind: "signed-in", token: "t", until: Date.now() + 60_000 })} />);
    await screen.findByText("Scenario inputs, 2026");
    const out = screen.getByRole("button", { name: "Sign out" });
    out.focus();
    fireEvent.pointerDown(out);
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

describe("the demo household", () => {
  test("is what a visitor who is not signed in sees, labelled as invented", async () => {
    render(<App auth={auth({ kind: "signed-out", words: "" })} />);
    expect(screen.getByRole("button", { name: "Demo household (invented)" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("note").textContent).toMatch(/Demo household \(invented\)\. Every name and figure here is made up/);
    // The engine pinned in engine.lock has no estimate yet: the page says so and shows the inputs.
    expect(await screen.findByText("Scenario inputs, 2026")).toBeTruthy();
    expect(screen.getByText(/Avery and Jordan Example/)).toBeTruthy();
  });

  test("the parameters view shows cited values with their confidence", async () => {
    location.hash = "#/params";
    render(<App auth={auth({ kind: "signed-out", words: "" })} />);
    expect(await screen.findByText("Tax year 2026 parameters")).toBeTruthy();
    expect(screen.getByText("Standard deduction", { selector: ".param-name" })).toBeTruthy();
    expect(screen.getAllByText("confirmed").length).toBeGreaterThan(5);
    expect(screen.getAllByText(/Rev\. Proc\./).length).toBeGreaterThan(0);
  });

  test("the files view lists the bundled files", async () => {
    location.hash = "#/files";
    render(<App auth={auth({ kind: "signed-out", words: "" })} />);
    expect(await screen.findByText("entities.json")).toBeTruthy();
    expect(screen.getByText("estimates/2026-scenario.json")).toBeTruthy();
  });
});

describe("switching views", () => {
  test("going to the demo and back does not read Drive again", async () => {
    const d = fakeDrive();
    vi.stubGlobal("fetch", d.fetch);
    render(<App auth={auth({ kind: "signed-in", token: "t", until: Date.now() + 60_000 })} />);
    await screen.findByText("Scenario inputs, 2026");
    const reads = d.requests.length;
    fireEvent.click(screen.getByRole("button", { name: "Demo household (invented)" }));
    fireEvent.click(screen.getByRole("button", { name: "Your Drive" }));
    expect(await screen.findByText(/invented fixture/)).toBeTruthy();
    expect(d.requests.length).toBe(reads);
  });

  test("the files view works without the engine", async () => {
    vi.resetModules();
    vi.doMock("../src/engine/useEngine", () => ({ useEngine: () => ({ kind: "error", message: "blocked by policy" }) }));
    const { App: Bare } = await import("../src/App");
    location.hash = "#/files";
    render(<Bare auth={auth({ kind: "signed-out", words: "" })} />);
    expect(screen.getByText("entities.json")).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Estimate" }));
    expect(await screen.findByText("The engine did not load")).toBeTruthy();
    vi.doUnmock("../src/engine/useEngine");
  });
});

describe("a view that fails", () => {
  test("says so in place instead of blanking the page", async () => {
    const { ViewBoundary } = await import("../src/components/ViewBoundary");
    const Boom = () => {
      throw new Error("a field the view needed was missing");
    };
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <ViewBoundary>
        <Boom />
      </ViewBoundary>,
    );
    quiet.mockRestore();
    expect(screen.getByText("This view could not be shown")).toBeTruthy();
    expect(screen.getByText("a field the view needed was missing")).toBeTruthy();
  });
});
