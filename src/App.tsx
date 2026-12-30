// The page: the app bar, the navigation, and the screen the address names.
// Below 900 px a drill-down is a sheet over its tab; from 900 px it is a page
// of its own in the main column. Whose data it shows is either the demo
// household (invented, bundled with the site) or the signed-in person's own
// data root in Google Drive.

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Auth, AuthState } from "./auth/start";
import { Skeleton, State } from "./components/ui";
import { ViewBoundary } from "./components/ViewBoundary";
import { DEMO_AS_OF, demoFiles, demoMeta } from "./demo";
import type { FileMeta } from "./drive/root";
import { useDataRoot } from "./drive/useDataRoot";
import { useEngine, type EngineState } from "./engine/useEngine";
import { computeEstimate, type EstimateState } from "./estimate/compute";
import { isTab, nameOf, useCloseDrillDown, useScreen, type Screen } from "./routes";
import { Deductions } from "./screens/Deductions";
import { Business } from "./screens/Business";
import { Gains } from "./screens/Gains";
import { Income } from "./screens/Income";
import { More } from "./screens/More";
import { Overview } from "./screens/Overview";
import { Payments } from "./screens/Payments";
import { Rental } from "./screens/Rental";
import { Wages } from "./screens/Wages";
import { Documents } from "./screens/Documents";
import { Sources } from "./screens/Sources";
import { TaxYear } from "./screens/TaxYear";
import { AccountSheet, AppBar, SampleBanner } from "./shell/AppBar";
import { Alert, Key, Offline, Refresh, Search, SignIn } from "./shell/icons";
import { SideNav, TabBar } from "./shell/Nav";
import { Sheet } from "./shell/Sheet";
import { PullToRefresh } from "./shell/PullToRefresh";
import { useMedia } from "./shell/useMedia";
import { employersOf, entitiesIn } from "./estimate/registry";

export type Source = "demo" | "drive";

/** What a screen reads: the data root's files and what Drive said of each. */
export interface Workspace {
  source: Source;
  files: Record<string, string>;
  meta: Record<string, FileMeta>;
}

export function App({ auth }: { auth: Auth }) {
  const [state, setState] = useState<AuthState>(auth.initial);
  const [source, setSource] = useState<Source>(auth.initial.kind === "signed-in" ? "drive" : "demo");
  const [account, setAccount] = useState<string | null>(() => auth.account());
  const [sheet, setSheet] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { screen, base } = useScreen();
  const closeDrill = useCloseDrillDown(base);
  // From 900 px a drill-down is a page of its own beside the list; below
  // that it is a sheet over its tab.
  const wide = useMedia("(min-width: 900px)");
  const engine = useEngine();

  const remember = useCallback(
    (email: string | null) => {
      auth.rememberAccount(email);
      setAccount(email);
    },
    [auth],
  );
  const ended = useCallback(() => setState(auth.ended()), [auth]);
  const signIn = (otherAccount = false) => setState(auth.signIn({ otherAccount }));
  // Set when the next render should put focus on the screen's heading: after
  // a change of screen, and after signing out (whose button goes away with
  // its sheet), so keyboard and screen-reader users keep their place.
  const refocus = useRef(false);
  const [, setFocusTick] = useState(0);
  const signOut = () => {
    setState(auth.signOut());
    setSource("demo");
    setSheet(false);
    refocus.current = true;
  };

  // A new screen names itself in the title; a new page starts at its top;
  // and (after the first load) focus goes to the new screen's heading, in the
  // sheet when a drill-down opened. Closing a drill-down sheet back to the
  // same tab changes neither: the page stays where it was, and the sheet
  // hands focus back to the link that opened it (or, when there is none, the
  // heading).
  const shown = useRef(screen);
  const shownBase = useRef(base);
  useEffect(() => {
    document.title = screen === "overview" ? "Tax portal" : `${nameOf(screen)} · Tax portal`;
    const closed = !wide && !isTab(shown.current) && screen === base && base === shownBase.current;
    if (closed) {
      requestAnimationFrame(() => {
        if (document.activeElement === document.body || !document.activeElement) {
          refocus.current = true;
          setFocusTick((n) => n + 1);
        }
      });
    } else {
      if ((isTab(screen) || wide) && typeof scrollTo === "function") scrollTo({ top: 0 });
      if (shown.current !== screen) refocus.current = true;
    }
    shown.current = screen;
    shownBase.current = base;
    // Only a change of screen moves anything: a window crossing 900 px just
    // moves the open drill-down between the sheet and the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, base]);
  // A window crossing 900 px moves an open drill-down between the sheet and
  // the page; if focus was inside what went away, it goes to the heading.
  const seenWide = useRef(wide);
  useEffect(() => {
    if (seenWide.current === wide) return;
    seenWide.current = wide;
    if (isTab(screen)) return;
    requestAnimationFrame(() => {
      if (!document.activeElement || document.activeElement === document.body) {
        refocus.current = true;
        setFocusTick((n) => n + 1);
      }
    });
  }, [wide, screen]);
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    const target =
      document.querySelector<HTMLElement>("dialog[open] h1") ??
      document.querySelector<HTMLElement>("#main h1") ??
      document.getElementById("main");
    if (!target) return;
    if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
    target.focus({ preventScroll: true });
  });

  const token = state.kind === "signed-in" ? state.token : null;
  const drive = useDataRoot(token, attempt, ended, remember);

  const files = source === "demo" ? demoFiles : drive.kind === "ready" ? drive.data.files : null;
  const meta = source === "demo" ? demoMeta : drive.kind === "ready" ? drive.data.meta : null;
  const workspace = useMemo<Workspace | null>(() => (files && meta ? { source, files, meta } : null), [source, files, meta]);
  const estimate = useMemo<EstimateState | null>(
    () => (workspace && engine.kind === "ready" ? computeEstimate(engine.engine, workspace.files, workspace.source === "demo" ? { asOf: DEMO_AS_OF } : {}) : null),
    [workspace, engine],
  );

  const reread = useCallback(() => setAttempt((n) => n + 1), []);
  const canReread = source === "drive" && state.kind === "signed-in" && drive.kind !== "loading" && drive.kind !== "idle";
  // Reading Drive again keeps the page as it is; a small note under the bar
  // says it is reading, and then that it is done (or the alert says it failed).
  const refreshing = source === "drive" && drive.kind === "ready" && !!drive.refreshing;
  // The data on screen is Drive's own, read without a failure.
  const readOk = source === "drive" && drive.kind === "ready" && !drive.refreshing && !drive.refreshError;
  // Which good read the note is for (0: none), so each one gets its full 3 s.
  const [done, setDone] = useState(0);
  const wasRefreshing = useRef(false);
  useEffect(() => {
    if (refreshing) {
      wasRefreshing.current = true;
      return;
    }
    // Done only when that read ended with Drive's data on screen: not on a
    // failure, an ended sign-in or a switch to the demo.
    const finished = wasRefreshing.current && readOk;
    wasRefreshing.current = false;
    if (finished) setDone((n) => n + 1);
  }, [refreshing, readOk]);
  // The note goes 3 s after its read ended, whatever happens meanwhile.
  const [gone, setGone] = useState(0);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setGone(done), 3000);
    return () => clearTimeout(t);
  }, [done]);
  // It shows only while the data on screen is a good read.
  const refreshText = refreshing ? "Reading your Drive again…" : done > gone && readOk ? "Your Drive has been read again." : "";

  const signInButton = (label: string, otherAccount = false) => (
    <button type="button" className="btn btn-primary" onClick={() => signIn(otherAccount)}>
      <SignIn size={18} />
      {label}
    </button>
  );
  const showDemo = (
    <button type="button" className="btn" onClick={() => setSource("demo")}>
      Show the demo household
    </button>
  );

  // What stands between the screen and the person's own data, when it is theirs.
  const blocked = ((): ReactNode => {
    if (state.kind === "leaving") {
      return <State icon={<SignIn size={22} />} title="Signing in with Google…" />;
    }
    if (source === "demo") return null;
    switch (state.kind) {
      case "off":
        return (
          <State icon={<Key size={22} />} title="Sign-in is not set up" action={showDemo}>
            <p>This copy of the site was built without its Google client ID, so it cannot read a Drive.</p>
          </State>
        );
      case "ended":
        return (
          <State
            icon={<Key size={22} />}
            tone="attention"
            title="Your sign-in has ended"
            action={
              <>
                {signInButton("Sign in again")}
                {showDemo}
              </>
            }
          >
            <p>Google signs this page in for an hour at a time. Sign in again to keep reading your Drive.</p>
          </State>
        );
      case "signed-out":
        return (
          <State icon={<SignIn size={22} />} title="Sign in to see your own data" action={signInButton("Sign in with Google")}>
            <p>
              Signing in lets this page see only the files Tax portal and its collector made in your Drive, for an hour
              at a time.
            </p>
          </State>
        );
    }
    switch (drive.kind) {
      case "idle":
      case "loading":
        return <Skeleton label="Reading your Drive…" />;
      case "none":
        return (
          <State
            icon={<Search size={22} />}
            title="No data yet"
            action={
              <>
                {signInButton("Use another Google account", true)}
                {showDemo}
              </>
            }
          >
            <p>
              This Google account&apos;s Drive holds no tax data. <code>taxc</code>, on your Mac, creates the data root
              in your Drive and uploads your tax data to it; this page reads it from there.
            </p>
          </State>
        );
      case "error":
        return (
          <State
            icon={<Offline size={22} />}
            tone="error"
            title="Your Drive could not be read"
            action={
              <button type="button" className="btn btn-primary" onClick={reread}>
                <Refresh size={18} />
                Try again
              </button>
            }
          >
            <p>{drive.message}</p>
          </State>
        );
      case "ready":
        return null;
    }
  })();

  const view = (sc: Screen) => (
    <ViewBoundary key={sc}>
      <ScreenView
        screen={sc}
        engine={engine}
        workspace={workspace}
        estimate={estimate}
        onAccount={() => setSheet(true)}
      />
    </ViewBoundary>
  );
  const drill = !isTab(screen) && !blocked ? screen : null;
  const page = wide && drill ? drill : base;

  return (
    <div className="app">
      <AppBar state={state} account={account} onSignIn={() => signIn()} onAccount={() => setSheet(true)} />
      <PullToRefresh enabled={canReread && !refreshing} onRefresh={reread} />
      {/* Always there, so a change of its words is announced. */}
      <p className={refreshText ? "toast" : "sr-only"} role="status">
        {refreshText && (
          <>
            <Refresh size={16} className={refreshing ? "spin" : undefined} />
            {refreshText}
          </>
        )}
      </p>
      <div className="layout">
        <SideNav screen={screen} base={base} />
        <main className="main" id="main" tabIndex={-1}>
          {state.kind === "signed-out" && state.words && (
            <p className="callout callout-attention" role="alert">
              {state.words}
            </p>
          )}
          {source === "drive" && drive.kind === "ready" && drive.refreshError && (
            <div className="callout callout-attention callout-row" role="alert">
              <p>Your Drive could not be read again: {drive.refreshError} These figures are from the last read.</p>
              <button
                type="button"
                className="btn btn-small"
                onClick={() => {
                  // This alert goes while Drive is read again: focus waits on the page.
                  document.getElementById("main")?.focus({ preventScroll: true });
                  reread();
                }}
              >
                Try again
              </button>
            </div>
          )}
          {source === "demo" && state.kind !== "leaving" && (
            <SampleBanner signedIn={state.kind === "signed-in"} onMine={() => setSource("drive")} />
          )}
          <div className="screen" key={page}>
            {blocked ?? view(page)}
          </div>
          <Footer />
        </main>
      </div>
      <TabBar base={base} />
      <Sheet open={drill !== null && !wide} title={drill ? nameOf(drill) : ""} heading={false} wide onClose={closeDrill}>
        {drill && !wide && view(drill)}
      </Sheet>
      <AccountSheet
        open={sheet}
        onClose={() => setSheet(false)}
        state={state}
        account={account}
        source={source}
        setSource={(s) => {
          setSource(s);
          setSheet(false);
        }}
        onSignIn={(other) => signIn(other)}
        onSignOut={signOut}
        onReread={() => {
          reread();
          setSheet(false);
        }}
        engine={engine.kind === "ready" ? engine.engine : null}
      />
    </div>
  );
}

function ScreenView({
  screen,
  engine,
  workspace,
  estimate,
  onAccount,
}: {
  screen: Screen;
  engine: EngineState;
  workspace: Workspace | null;
  estimate: EstimateState | null;
  onAccount: () => void;
}) {
  if (screen === "more") return <More onAccount={onAccount} />;
  // The sources need no engine: what is in the data root shows whatever the engine does.
  if (screen === "sources" && workspace) {
    return <Sources workspace={workspace} engine={engine.kind === "ready" ? engine.engine : null} estimate={estimate} />;
  }
  // Nor do the documents: they come from the index, not the estimate.
  if (screen === "documents" && workspace) return <Documents workspace={workspace} />;
  if (engine.kind === "error") {
    return (
      <State
        icon={<Alert size={22} />}
        tone="error"
        title="The engine did not load"
        action={
          <button type="button" className="btn btn-primary" onClick={() => location.reload()}>
            <Refresh size={18} />
            Reload
          </button>
        }
      >
        <p>{engine.message}</p>
        <p className="muted small">If the site changed since this page opened, reloading it fetches the new engine.</p>
      </State>
    );
  }
  if (screen === "year") {
    return engine.kind === "ready" ? <TaxYear engine={engine.engine} /> : <Skeleton label="Loading the engine…" />;
  }
  if (!workspace) return <Skeleton label="Reading your Drive…" />;
  if (engine.kind === "loading" || !estimate) return <Skeleton label="Working out the estimate…" />;
  switch (screen) {
    case "overview":
      return <Overview estimate={estimate} workspace={workspace} />;
    case "income":
      return <Income estimate={estimate} />;
    case "wages":
      return <Wages estimate={estimate} employers={employersOf(entitiesIn(workspace.files))} />;
    case "gains":
      return <Gains estimate={estimate} />;
    case "business":
      return <Business estimate={estimate} />;
    case "rental":
      return <Rental estimate={estimate} />;
    case "deductions":
      return <Deductions estimate={estimate} />;
    case "payments":
      return <Payments estimate={estimate} workspace={workspace} />;
  }
}

function Footer() {
  return (
    <footer className="foot">
      <a href="privacy.html">Privacy policy</a>
      <a href="https://github.com/money-toolbelt/tax-portal">Source code</a>
    </footer>
  );
}
