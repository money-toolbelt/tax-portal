// The bar across the top (the app's name, and sign-in or the account), the
// sample-data note over the demo household, and the account sheet.

import type { Source } from "../App";
import type { AuthState } from "../auth/start";
import type { Engine } from "../engine/engine";
import { Person, Refresh, SignIn, SignOut } from "./icons";
import { Logo } from "./Logo";
import { Sheet } from "./Sheet";

export function AppBar({
  state,
  account,
  onSignIn,
  onAccount,
}: {
  state: AuthState;
  account: string | null;
  onSignIn: () => void;
  onAccount: () => void;
}) {
  const signedIn = state.kind === "signed-in";
  return (
    <header className="bar">
      <div className="bar-inner">
        <a className="brand" href="#/" aria-label="Tax, overview">
          <Logo className="brand-logo" />
          <span className="brand-name">Tax</span>
        </a>
        <span className="bar-space" />
        {signedIn ? (
          <button type="button" className="avatar" aria-label={`Account: ${account ?? "signed in"}`} onClick={onAccount}>
            {(account ?? "?").charAt(0).toUpperCase()}
          </button>
        ) : state.kind === "off" || state.kind === "leaving" ? (
          <button type="button" className="icon-btn" aria-label="Account and privacy" onClick={onAccount}>
            <Person size={22} />
          </button>
        ) : (
          <>
            <button type="button" className="icon-btn" aria-label="Account and privacy" onClick={onAccount}>
              <Person size={22} />
            </button>
            <button type="button" className="btn btn-primary btn-pill" onClick={onSignIn}>
              Sign in
            </button>
          </>
        )}
      </div>
    </header>
  );
}

/** Above the demo household: what it is, and the way to one's own data. */
export function SampleBanner({ signedIn, onMine }: { signedIn: boolean; onMine: () => void }) {
  return (
    <div className="sample" role="note">
      <span className="sample-dot" aria-hidden="true" />
      <p>
        <strong>Sample data</strong>
        {" · an invented household"}
      </p>
      {signedIn && (
        <button type="button" className="btn btn-small" onClick={onMine}>
          Show my data
        </button>
      )}
    </div>
  );
}

export function AccountSheet({
  open,
  onClose,
  state,
  account,
  source,
  setSource,
  onSignIn,
  onSignOut,
  onReread,
  engine,
}: {
  open: boolean;
  onClose: () => void;
  state: AuthState;
  account: string | null;
  source: Source;
  setSource: (s: Source) => void;
  onSignIn: (otherAccount: boolean) => void;
  onSignOut: () => void;
  /** Read the data root again (what pull-to-refresh does). */
  onReread: () => void;
  engine: Engine | null;
}) {
  const signedIn = state.kind === "signed-in";
  return (
    <Sheet open={open} title={signedIn ? "Account" : "Account and privacy"} onClose={onClose}>
      {signedIn ? (
        <>
          <p>
            Signed in as <strong>{account ?? "your Google account"}</strong>. This page sees only the files Tax portal
            and its collector made in your Drive.
          </p>
          <div className="segmented" role="group" aria-label="Whose data">
            <button type="button" className="segment" aria-pressed={source === "drive"} onClick={() => setSource("drive")}>
              My data
            </button>
            <button type="button" className="segment" aria-pressed={source === "demo"} onClick={() => setSource("demo")}>
              Demo household
            </button>
          </div>
          {source === "drive" && (
            <button type="button" className="btn" onClick={onReread}>
              <Refresh size={18} />
              Read my Drive again
            </button>
          )}
          <button type="button" className="btn" onClick={() => onSignIn(true)}>
            Use another Google account
          </button>
          <button type="button" className="btn" onClick={onSignOut}>
            <SignOut size={18} />
            Sign out
          </button>
        </>
      ) : state.kind === "off" ? (
        <p>Sign-in is not set up on this copy of the site, so it shows the demo household only.</p>
      ) : (
        <>
          <p>
            Signing in with Google lets this page read your tax data from your own Drive. It sees only the files Tax
            portal and its collector made there (the <code>drive.file</code> permission), for an hour at a time, and
            computes everything in this page. There is no server.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => onSignIn(false)}>
            <SignIn size={18} />
            Sign in with Google
          </button>
        </>
      )}
      <ul className="rows link-rows">
        <li className="row">
          <a className="row-link" href="privacy.html">
            Privacy policy
          </a>
        </li>
        <li className="row">
          <a className="row-link" href="https://github.com/money-toolbelt/tax-portal">
            Source code
          </a>
        </li>
      </ul>
      {engine && (
        <p className="muted small">
          Engine: tax-wasm {engine.version}, from tax-engine {__ENGINE_COMMIT__.slice(0, 7)}, built with Rust{" "}
          {__ENGINE_RUST__}.
        </p>
      )}
    </Sheet>
  );
}
