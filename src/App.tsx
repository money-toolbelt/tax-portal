// The page: the app bar, the navigation, and the screen the address names.
// Whose data it shows is either the demo household (invented, bundled with
// the site) or the signed-in person's own data root in Google Drive.

import { CloudOff, FolderSearch, KeyRound, LogIn, RotateCw, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Auth, AuthState } from "./auth/start";
import { Skeleton, State } from "./components/ui";
import { ViewBoundary } from "./components/ViewBoundary";
import { demoFiles, demoMeta } from "./demo";
import type { FileMeta } from "./drive/root";
import { useDataRoot } from "./drive/useDataRoot";
import { useEngine, type EngineState } from "./engine/useEngine";
import { computeEstimate, type EstimateState } from "./estimate/compute";
import { SCREENS, useScreen, type Screen } from "./routes";
import { Deductions } from "./screens/Deductions";
import { Gains } from "./screens/Gains";
import { Income } from "./screens/Income";
import { Overview } from "./screens/Overview";
import { Payments } from "./screens/Payments";
import { Sources } from "./screens/Sources";
import { TaxYear } from "./screens/TaxYear";
import { AccountSheet, AppBar, SampleBanner } from "./shell/AppBar";
import { BottomNav, SideNav } from "./shell/Nav";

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
  const [screen] = useScreen();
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
  const signOut = () => {
    setState(auth.signOut());
    setSource("demo");
    setSheet(false);
    refocus.current = true;
  };

  // A new screen starts at its top, names itself in the title, and (after
  // the first load) takes focus at its heading.
  const shown = useRef(screen);
  useEffect(() => {
    document.title = screen === "overview" ? "Tax portal" : `${SCREENS.find((s) => s.id === screen)?.name} · Tax portal`;
    if (typeof scrollTo === "function") scrollTo({ top: 0 });
    if (shown.current !== screen) refocus.current = true;
    shown.current = screen;
  }, [screen]);
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    const target = document.querySelector<HTMLElement>("#main h1") ?? document.getElementById("main");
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
    () => (workspace && engine.kind === "ready" ? computeEstimate(engine.engine, workspace.files, { demo: workspace.source === "demo" }) : null),
    [workspace, engine],
  );

  const signInButton = (label: string, otherAccount = false) => (
    <button type="button" className="btn btn-primary" onClick={() => signIn(otherAccount)}>
      <LogIn size={18} aria-hidden="true" />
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
      return <State icon={<LogIn size={22} />} title="Signing in with Google…" />;
    }
    if (source === "demo") return null;
    switch (state.kind) {
      case "off":
        return (
          <State icon={<KeyRound size={22} />} title="Sign-in is not set up" action={showDemo}>
            <p>This copy of the site was built without its Google client ID, so it cannot read a Drive.</p>
          </State>
        );
      case "ended":
        return (
          <State
            icon={<KeyRound size={22} />}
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
          <State icon={<LogIn size={22} />} title="Sign in to see your own data" action={signInButton("Sign in with Google")}>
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
            icon={<FolderSearch size={22} />}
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
            icon={<CloudOff size={22} />}
            tone="error"
            title="Your Drive could not be read"
            action={
              <button type="button" className="btn btn-primary" onClick={() => setAttempt((n) => n + 1)}>
                <RotateCw size={18} aria-hidden="true" />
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

  return (
    <div className="app">
      <AppBar state={state} account={account} onSignIn={() => signIn()} onAccount={() => setSheet(true)} />
      <div className="layout">
        <SideNav screen={screen} />
        <main className="main" id="main" tabIndex={-1}>
          {state.kind === "signed-out" && state.words && (
            <p className="callout callout-attention" role="alert">
              {state.words}
            </p>
          )}
          {source === "demo" && state.kind !== "leaving" && (
            <SampleBanner signedIn={state.kind === "signed-in"} onMine={() => setSource("drive")} />
          )}
          {blocked ?? (
            <ViewBoundary key={screen}>
              <ScreenView screen={screen} engine={engine} workspace={workspace} estimate={estimate} />
            </ViewBoundary>
          )}
          <Footer />
        </main>
      </div>
      <BottomNav screen={screen} />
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
}: {
  screen: Screen;
  engine: EngineState;
  workspace: Workspace | null;
  estimate: EstimateState | null;
}) {
  // The sources need no engine: what is in the data root shows whatever the engine does.
  if (screen === "sources" && workspace) {
    return <Sources workspace={workspace} engine={engine.kind === "ready" ? engine.engine : null} estimate={estimate} />;
  }
  if (engine.kind === "error") {
    return (
      <State
        icon={<TriangleAlert size={22} />}
        tone="error"
        title="The engine did not load"
        action={
          <button type="button" className="btn btn-primary" onClick={() => location.reload()}>
            <RotateCw size={18} aria-hidden="true" />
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
    case "gains":
      return <Gains estimate={estimate} />;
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
