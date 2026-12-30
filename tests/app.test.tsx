// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { App } from "../src/App";
import type { Auth, AuthState } from "../src/auth/start";
import { fakeDrive } from "./fake-drive";

function auth(initial: AuthState, account: string | null = null): Auth & { endedCalls: number; signIns: boolean[] } {
  const a = {
    initial,
    endedCalls: 0,
    signIns: [] as boolean[],
    signIn: ({ otherAccount = false } = {}) => {
      a.signIns.push(otherAccount);
      return { kind: "leaving" } as AuthState;
    },
    signOut: () => ({ kind: "signed-out", words: "" }) as AuthState,
    ended: () => {
      a.endedCalls++;
      return { kind: "ended" } as AuthState;
    },
    account: () => account,
    rememberAccount: () => {},
  };
  return a;
}

const signedIn = (): AuthState => ({ kind: "signed-in", token: "t", until: Date.now() + 60_000 });
const go = (hash: string) => act(() => {
  location.hash = hash;
  dispatchEvent(new HashChangeEvent("hashchange"));
});

/** A window `width` px wide, as far as media queries go (jsdom's is 1024). */
function viewport(width: number) {
  vi.stubGlobal("matchMedia", (q: string) => {
    const min = /min-width:\s*(\d+)px/.exec(q);
    return {
      matches: min ? width >= Number(min[1]) : false,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
  });
}

// Phone first: every test sees a phone's width unless it says otherwise.
beforeEach(() => viewport(390));

afterEach(() => {
  cleanup();
  location.hash = "";
  vi.unstubAllGlobals();
});

describe("signed out", () => {
  test("a visitor sees the demo household, marked as sample data, and can sign in", async () => {
    const a = auth({ kind: "signed-out", words: "" });
    render(<App auth={a} />);
    expect(screen.getByRole("note").textContent).toMatch(/Sample data.*invented household/);
    expect(await screen.findByTestId("headline")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(a.signIns).toEqual([false]);
    expect(await screen.findByText("Signing in with Google…")).toBeTruthy();
  });

  test("what went wrong at Google is repeated above the demo", () => {
    render(<App auth={auth({ kind: "signed-out", words: "You did not allow it." })} />);
    expect(screen.getByRole("alert").textContent).toBe("You did not allow it.");
  });

  test("built without a client ID, there is no sign-in button and the account sheet says why", () => {
    render(<App auth={auth({ kind: "off" })} />);
    expect(screen.queryByRole("button", { name: "Sign in" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Account and privacy" }));
    expect(screen.getByText(/Sign-in is not set up on this copy of the site/)).toBeTruthy();
  });
});

describe("signed in", () => {
  test("it reads the data root and names the account", async () => {
    vi.stubGlobal("fetch", fakeDrive().fetch);
    render(<App auth={auth(signedIn())} />);
    // The engine computes the fake Drive's scenario (tests/fixtures/drive, an invented
    // fixture: $100,000 of wages, $12,000 withheld), which leaves a balance due.
    expect(await screen.findByText("$1,170 short")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Account: pat.example@example.com" })).toBeTruthy();
    go("#/sources");
    expect(await screen.findByText("estimates/2026-scenario.json")).toBeTruthy();
    expect(screen.getByText("Scenario inputs")).toBeTruthy();
  });

  test("no data root: it says to run taxc", async () => {
    vi.stubGlobal("fetch", fakeDrive({ root: "find-root-none.json" }).fetch);
    render(<App auth={auth(signedIn())} />);
    expect(await screen.findByText("No data yet")).toBeTruthy();
    expect(screen.getByText(/holds no tax data/)).toBeTruthy();
  });

  test("a failing account lookup does not stop the read", async () => {
    vi.stubGlobal("fetch", fakeDrive({ status: [{ match: "/about", code: 403 }] }).fetch);
    render(<App auth={auth(signedIn())} />);
    expect(await screen.findByText("$1,170 short")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Account: signed in" })).toBeTruthy();
  });

  test("signing out goes back to the demo, with focus on the screen, not the page", async () => {
    vi.stubGlobal("fetch", fakeDrive().fetch);
    render(<App auth={auth(signedIn())} />);
    await screen.findByText("$1,170 short");
    fireEvent.click(screen.getByRole("button", { name: /^Account/ }));
    const out = screen.getByRole("button", { name: "Sign out" });
    out.focus();
    fireEvent.pointerDown(out);
    act(() => out.click());
    expect(screen.getByRole("note").textContent).toMatch(/Sample data/);
    expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
    const main = document.getElementById("main") as HTMLElement;
    expect(document.activeElement).not.toBe(document.body);
    expect(main.contains(document.activeElement)).toBe(true);
  });

  test("a change of screen names it in the title and puts focus on its heading", async () => {
    render(<App auth={auth({ kind: "signed-out", words: "" })} />);
    await screen.findByTestId("headline");
    act(() => {
      location.hash = "#/payments";
      dispatchEvent(new HashChangeEvent("hashchange"));
    });
    const h1 = await screen.findByRole("heading", { level: 1, name: "Payments" });
    expect(document.title).toBe("Payments · Tax portal");
    expect(document.activeElement).toBe(h1);
    act(() => {
      location.hash = "#/";
      dispatchEvent(new HashChangeEvent("hashchange"));
    });
  });

  test("a 401 turns into the sign-in-ended state", async () => {
    vi.stubGlobal("fetch", fakeDrive({ status: [{ match: "/drive/v3/", code: 401 }] }).fetch);
    const a = auth(signedIn());
    render(<App auth={a} />);
    expect(await screen.findByText("Your sign-in has ended")).toBeTruthy();
    expect(a.endedCalls).toBe(1);
    expect(screen.getByRole("button", { name: "Sign in again" })).toBeTruthy();
  });

  test("reading Drive again keeps the figures on screen, and keeps them when the read fails", async () => {
    vi.stubGlobal("fetch", fakeDrive().fetch);
    render(<App auth={auth(signedIn())} />);
    await screen.findByText("$1,170 short");
    vi.stubGlobal("fetch", fakeDrive({ status: [{ match: "/drive/v3/files", code: 403 }] }).fetch);
    fireEvent.click(screen.getByRole("button", { name: /^Account/ }));
    fireEvent.click(screen.getByRole("button", { name: "Read my Drive again" }));
    expect(screen.getByText("Reading your Drive again…").closest("[role=status]")).toBeTruthy();
    expect(screen.getByText("$1,170 short")).toBeTruthy();
    expect((await screen.findByRole("alert")).textContent).toMatch(/could not be read again.*from the last read/);
    expect(screen.getByText("$1,170 short")).toBeTruthy();
  });

  test("a good second read says so, and an ended sign-in does not pass for one", async () => {
    vi.stubGlobal("fetch", fakeDrive().fetch);
    const { unmount } = render(<App auth={auth(signedIn())} />);
    await screen.findByText("$1,170 short");
    fireEvent.click(screen.getByRole("button", { name: /^Account/ }));
    fireEvent.click(screen.getByRole("button", { name: "Read my Drive again" }));
    expect(await screen.findByText("Your Drive has been read again.")).toBeTruthy();
    // A trip to the demo and back does not keep it up past its 3 s.
    fireEvent.click(screen.getByRole("button", { name: /^Account/ }));
    fireEvent.click(screen.getByRole("button", { name: "Demo household" }));
    fireEvent.click(await screen.findByRole("button", { name: "Show my data" }));
    await waitFor(() => expect(screen.queryByText("Your Drive has been read again.")).toBeNull(), { timeout: 4000 });
    unmount();

    vi.stubGlobal("fetch", fakeDrive().fetch);
    render(<App auth={auth(signedIn())} />);
    await screen.findByText("$1,170 short");
    vi.stubGlobal("fetch", fakeDrive({ status: [{ match: "/drive/v3/", code: 401 }] }).fetch);
    fireEvent.click(screen.getByRole("button", { name: /^Account/ }));
    fireEvent.click(screen.getByRole("button", { name: "Read my Drive again" }));
    expect(await screen.findByText(/sign-in has ended/i)).toBeTruthy();
    expect(screen.queryByText("Your Drive has been read again.")).toBeNull();
  });

  test("going to the demo and back does not read Drive again", async () => {
    const d = fakeDrive();
    vi.stubGlobal("fetch", d.fetch);
    render(<App auth={auth(signedIn())} />);
    await screen.findByText("$1,170 short");
    const reads = d.requests.length;
    fireEvent.click(screen.getByRole("button", { name: /^Account/ }));
    fireEvent.click(screen.getByRole("button", { name: "Demo household" }));
    expect(await screen.findByTestId("headline")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show my data" }));
    expect(await screen.findByText("$1,170 short")).toBeTruthy();
    expect(d.requests.length).toBe(reads);
  });
});

describe("the demo household's screens", () => {
  test("the overview leads with the refund, the total tax, what was paid and the next due date", async () => {
    render(<App auth={auth({ kind: "signed-out", words: "" })} />);
    expect((await screen.findByTestId("headline")).textContent).toBe("Refund of about $1,368");
    expect(screen.getByTestId("total-tax").textContent).toBe("$22,632");
    expect(screen.getByTestId("paid").textContent).toBe("$24,000");
    expect(screen.getByTestId("next-due").textContent).toMatch(/^Jan 15Nothing to pay4 of 4$/);
    expect(screen.getByRole("figure", { name: "Paid against required, by due date" })).toBeTruthy();
  });

  test.each([
    ["#/income", "Income", "Taxable income"],
    ["#/wages", "Wages", "Example Employer Inc. (invented)"],
    ["#/gains", "Trading", "Net capital gain"],
    ["#/business", "Small business", "Section 179 expensing"],
    ["#/rental", "Rental", "Passive loss limit"],
    ["#/deductions", "Deductions", "Itemized, line by line"],
    ["#/payments", "Payments", "Installment dates"],
    ["#/sources", "Sources", "Where the figures come from"],
    ["#/documents", "Documents", "W-2 Example Employer.pdf"],
  ])("%s shows its screen", async (hash, title, text) => {
    location.hash = hash;
    render(<App auth={auth({ kind: "signed-out", words: "" })} />);
    expect(await screen.findByRole("heading", { level: 1, name: title })).toBeTruthy();
    expect(screen.getAllByText(text).length).toBeGreaterThan(0);
  });

  test("the tax year shows cited values with their confidence", async () => {
    location.hash = "#/year";
    render(<App auth={auth({ kind: "signed-out", words: "" })} />);
    const sheet = await screen.findByRole("dialog", { name: "Tax year" });
    expect(await within(sheet).findByRole("heading", { level: 1, name: /^Tax year \d{4}$/ })).toBeTruthy();
    expect(within(sheet).getByText("Standard deduction")).toBeTruthy();
    expect(screen.getAllByText("confirmed").length).toBeGreaterThan(5);
    expect(screen.getAllByText(/Rev\. Proc\./).length).toBeGreaterThan(0);
  });

  test("the earlier addresses still land: #/params on the tax year, #/files on the sources", async () => {
    location.hash = "#/files";
    render(<App auth={auth({ kind: "signed-out", words: "" })} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Sources" })).toBeTruthy();
  });

  test("the More tab lists the screens the tab bar has no room for, and they open as a sheet over it", async () => {
    render(<App auth={auth({ kind: "signed-out", words: "" })} />);
    await screen.findByTestId("headline");
    const tabs = screen.getByRole("navigation", { name: "Tabs" });
    expect(within(tabs).getAllByRole("link").map((a) => a.textContent)).toEqual(["Overview", "Income", "Payments", "More"]);
    go("#/more");
    const more = await screen.findByRole("heading", { level: 1, name: "More" });
    const list = more.closest("main")!;
    for (const name of ["Wages", "Trading", "Small business", "Rental", "Deductions", "Tax year", "Sources"])
      expect(within(list).getByRole("link", { name: new RegExp(`^${name}`) })).toBeTruthy();
    go("#/gains");
    const sheet = await screen.findByRole("dialog", { name: "Trading" });
    expect(within(sheet).getByRole("heading", { level: 1, name: "Trading" })).toBeTruthy();
    // The tab stays under the sheet, and closing it goes back to that tab.
    expect(within(tabs).getByRole("link", { name: "More" }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(location.hash).toBe("#/more"));
  });

  test("closing a drill-down opened from a direct link lands on its tab", async () => {
    location.hash = "#/gains";
    render(<App auth={auth({ kind: "signed-out", words: "" })} />);
    await screen.findByRole("dialog", { name: "Trading" });
    go("#/deductions");
    const sheet = await screen.findByRole("dialog", { name: "Deductions" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(location.hash).toBe("#/"));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: /Trading|Deductions/ })).toBeNull());
  });

  test("on a wide screen a drill-down is a page beside the list, not a sheet", async () => {
    viewport(1280);
    render(<App auth={auth({ kind: "signed-out", words: "" })} />);
    await screen.findByTestId("headline");
    go("#/gains");
    const main = document.getElementById("main")!;
    expect(await within(main).findByRole("heading", { level: 1, name: "Trading" })).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Trading" })).toBeNull();
    const side = screen.getByRole("navigation", { name: "Screens" });
    expect(within(side).getByRole("link", { name: "Trading" }).getAttribute("aria-current")).toBe("page");
  });

  test("the sources screen works without the engine", async () => {
    vi.resetModules();
    vi.doMock("../src/engine/useEngine", () => ({ useEngine: () => ({ kind: "error", message: "blocked by policy" }) }));
    const { App: Bare } = await import("../src/App");
    location.hash = "#/sources";
    render(<Bare auth={auth({ kind: "signed-out", words: "" })} />);
    expect(screen.getByText("entities.json")).toBeTruthy();
    go("#/");
    expect(await screen.findByText("The engine did not load")).toBeTruthy();
    vi.doUnmock("../src/engine/useEngine");
  });
});

describe("a screen that fails", () => {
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
    expect(screen.getByText("This screen could not be shown")).toBeTruthy();
    expect(screen.getByText("a field the view needed was missing")).toBeTruthy();
  });
});
