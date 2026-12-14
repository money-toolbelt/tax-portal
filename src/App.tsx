import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { Auth, AuthState } from "./auth/start";
import { EstimateView } from "./components/EstimateView";
import { FilesView } from "./components/FilesView";
import { ParamsView } from "./components/ParamsView";
import { Notice } from "./components/ui";
import { ViewBoundary } from "./components/ViewBoundary";
import { DEMO_LABEL, demoFiles, demoMeta } from "./demo";
import type { FileMeta } from "./drive/root";
import { useDataRoot } from "./drive/useDataRoot";
import type { Engine } from "./engine/engine";
import { useEngine, type EngineState } from "./engine/useEngine";

export type Source = "demo" | "drive";
const TABS = [
  { id: "estimate", name: "Estimate" },
  { id: "params", name: "Tax-year parameters" },
  { id: "files", name: "Files" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const tabIn = (hash: string): Tab => TABS.find((t) => `#/${t.id}` === hash)?.id ?? "estimate";

function useTab(): [Tab, (t: Tab) => void] {
  const [tab, setTab] = useState<Tab>(() => tabIn(location.hash));
  useEffect(() => {
    const on = () => setTab(tabIn(location.hash));
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return [tab, (t) => (location.hash = `#/${t}`)];
}

export function App({ auth }: { auth: Auth }) {
  const [state, setState] = useState<AuthState>(auth.initial);
  const [source, setSource] = useState<Source>(auth.initial.kind === "signed-in" ? "drive" : "demo");
  const [account, setAccount] = useState<string | null>(() => auth.account());
  const [tab, setTab] = useTab();
  const engine = useEngine();
  const remember = useCallback(
    (email: string | null) => {
      auth.rememberAccount(email);
      setAccount(email);
    },
    [auth],
  );
  const signIn = (otherAccount = false) => setState(auth.signIn({ otherAccount }));
  const ended = useCallback(() => setState(auth.ended()), [auth]);

  return (
    <div className="app">
      <header className="top">
        <h1 className="brand">Tax portal</h1>
        <div className="switch" role="group" aria-label="Whose data">
          <button type="button" aria-pressed={source === "demo"} onClick={() => setSource("demo")}>
            {DEMO_LABEL}
          </button>
          <button type="button" aria-pressed={source === "drive"} onClick={() => setSource("drive")}>
            Your Drive
          </button>
        </div>
        {state.kind === "signed-in" && (
          <div className="account">
            <span className="muted">{account ?? "Signed in"}</span>
            <button type="button" onClick={() => setState(auth.signOut())}>
              Sign out
            </button>
          </div>
        )}
      </header>
      <main className="page">
        {source === "demo" ? (
          <p className="demo-banner" role="note">
            <strong>{DEMO_LABEL}.</strong> Every name and figure here is made up, and it is bundled with the site. Choose
            Your Drive and sign in to see your own.
          </p>
        ) : (
          <p className="lede">
            Your own tax data, read from your Google Drive and computed here, in the page. There is no server: your data
            goes only between your browser and Google.
          </p>
        )}
        <nav className="tabs" aria-label="Views">
          {TABS.map((t) => (
            <a key={t.id} href={`#/${t.id}`} aria-current={tab === t.id ? "page" : undefined} onClick={() => setTab(t.id)}>
              {t.name}
            </a>
          ))}
        </nav>
        {/* The Drive side stays mounted while another view shows, so switching
            to the demo or the parameters and back does not read Drive again. */}
        <div hidden={source !== "drive" || tab === "params"}>
          <Drive state={state} remember={remember} signIn={signIn} ended={ended} engine={engine} tab={tab} />
        </div>
        {tab === "params" ? (
          <ViewBoundary key="params">
            <NeedsEngine engine={engine}>{(e) => <ParamsView engine={e} initialYear={new Date().getFullYear()} />}</NeedsEngine>
          </ViewBoundary>
        ) : (
          source === "demo" && <Workspace tab={tab} engine={engine} files={demoFiles} meta={demoMeta} />
        )}
      </main>
      <Footer engine={engine.kind === "ready" ? engine.engine : null} />
    </div>
  );
}

/** The engine's views wait for it; a view that does not use it never does. */
function NeedsEngine({ engine, children }: { engine: EngineState; children: (e: Engine) => ReactNode }) {
  if (engine.kind === "loading") return <Notice title="Loading the engine…" />;
  if (engine.kind === "error") {
    return (
      <Notice
        title="The engine did not load"
        action={
          <button type="button" onClick={() => location.reload()}>
            Try again
          </button>
        }
      >
        <p>{engine.message}</p>
        <p className="muted small">If the site changed since this page opened, reloading it fetches the new engine.</p>
      </Notice>
    );
  }
  return <>{children(engine.engine)}</>;
}

function Workspace({
  tab,
  engine,
  files,
  meta,
}: {
  tab: Tab;
  engine: EngineState;
  files: Record<string, string>;
  meta: Record<string, FileMeta>;
}) {
  return (
    <ViewBoundary key={tab}>
      {tab === "files" ? (
        <FilesView meta={meta} read={files} />
      ) : (
        <NeedsEngine engine={engine}>{(e) => <EstimateView engine={e} files={files} />}</NeedsEngine>
      )}
    </ViewBoundary>
  );
}

function Drive({
  state,
  remember,
  signIn,
  ended,
  engine,
  tab,
}: {
  state: AuthState;
  remember: (email: string | null) => void;
  signIn: (otherAccount?: boolean) => void;
  ended: () => void;
  engine: EngineState;
  tab: Tab;
}) {
  const button = (label: string, otherAccount = false) => (
    <button type="button" className="primary" onClick={() => signIn(otherAccount)}>
      {label}
    </button>
  );
  switch (state.kind) {
    case "off":
      return (
        <Notice title="Sign-in is not set up">
          <p>This copy of the site was built without its Google client ID, so it cannot read a Drive.</p>
        </Notice>
      );
    case "leaving":
      return <Notice title="Signing in with Google…" />;
    case "ended":
      return (
        <Notice title="Your sign-in has ended" action={button("Sign in again")}>
          <p>Google signs this page in for an hour at a time. Sign in again to keep reading your Drive.</p>
        </Notice>
      );
    case "signed-out":
      return (
        <Notice title="Your data" action={button("Sign in with Google")}>
          {state.words && <p className="warn">{state.words}</p>}
          <p>
            Signing in lets this page see only the files Tax portal and its collector made in your Drive (the{" "}
            <code>drive.file</code> permission), for an hour at a time.
          </p>
        </Notice>
      );
    case "signed-in":
      return (
        <SignedIn
          token={state.token}
          remember={remember}
          ended={ended}
          otherAccount={button("Use another Google account", true)}
          engine={engine}
          tab={tab}
        />
      );
  }
}

function SignedIn({
  token,
  remember,
  ended,
  otherAccount,
  engine,
  tab,
}: {
  token: string;
  remember: (email: string | null) => void;
  ended: () => void;
  otherAccount: ReactNode;
  engine: EngineState;
  tab: Tab;
}) {
  const [attempt, setAttempt] = useState(0);
  const data = useDataRoot(token, attempt, ended, remember);
  switch (data.kind) {
    case "loading":
      return <Notice title="Reading your Drive…" />;
    case "none":
      return (
        <Notice title="No data yet" action={otherAccount}>
          <p>{data.message}</p>
          <p>
            <code>taxc</code> creates the data root in your Drive and uploads your tax data to it; this page reads it
            from there.
          </p>
        </Notice>
      );
    case "error":
      return (
        <Notice
          title="Your Drive could not be read"
          action={
            <button type="button" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </button>
          }
        >
          <p>{data.message}</p>
        </Notice>
      );
    case "ready":
      return <Workspace tab={tab} engine={engine} files={data.data.files} meta={data.data.meta} />;
  }
}

export function Footer({ engine }: { engine: Engine | null }) {
  return (
    <footer className="foot">
      <a href="privacy.html">Privacy policy</a> · <a href="https://github.com/money-toolbelt/tax-portal">Source</a>
      {engine && (
        <>
          {" "}
          · Engine: tax-wasm {engine.version}, from{" "}
          <a href={`https://github.com/money-toolbelt/tax-engine/tree/${__ENGINE_COMMIT__}`}>
            tax-engine {__ENGINE_COMMIT__.slice(0, 7)}
          </a>
          , built with Rust {__ENGINE_RUST__}
        </>
      )}
    </footer>
  );
}
