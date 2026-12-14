import { useCallback, useState, type ReactNode } from "react";
import type { Auth, AuthState } from "./auth/start";
import { FilesView } from "./components/FilesView";
import { Notice } from "./components/ui";
import { useDataRoot } from "./drive/useDataRoot";

export function App({ auth }: { auth: Auth }) {
  const [state, setState] = useState<AuthState>(auth.initial);
  const [account, setAccount] = useState<string | null>(() => auth.account());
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
        <p className="lede">
          A tax workspace that runs in your browser. It reads your own tax data from your own Google Drive and computes
          here, in the page. There is no server: your data goes only between your browser and Google.
        </p>
        <Drive state={state} remember={remember} signIn={signIn} ended={ended} />
      </main>
      <Footer />
    </div>
  );
}

function Drive({
  state,
  remember,
  signIn,
  ended,
}: {
  state: AuthState;
  remember: (email: string | null) => void;
  signIn: (otherAccount?: boolean) => void;
  ended: () => void;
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
      return <SignedIn token={state.token} remember={remember} ended={ended} otherAccount={button("Use another Google account", true)} />;
  }
}

function SignedIn({
  token,
  remember,
  ended,
  otherAccount,
}: {
  token: string;
  remember: (email: string | null) => void;
  ended: () => void;
  otherAccount: ReactNode;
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
      return <FilesView meta={data.data.meta} read={data.data.files} />;
  }
}

export function Footer() {
  return (
    <footer className="foot">
      <a href="privacy.html">Privacy policy</a> · <a href="https://github.com/money-toolbelt/tax-portal">Source</a>
    </footer>
  );
}
