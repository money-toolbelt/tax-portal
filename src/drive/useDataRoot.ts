import { useEffect, useState } from "react";
import { DriveError, SignInEnded } from "./http";
import { NoDataRoot, accountEmail, readDataRoot, type DataRoot } from "./root";

export type DataRootState =
  | { kind: "loading" }
  | { kind: "ready"; data: DataRoot }
  | { kind: "none"; message: string }
  | { kind: "error"; message: string };

/** Read the data root with `token`. `onEnded` is called on a 401; `onAccount` with the account's address. */
export function useDataRoot(
  token: string,
  attempt: number,
  onEnded: () => void,
  onAccount: (email: string | null) => void,
): DataRootState {
  // Each answer is kept with the read it answers, so a new token or a retry
  // shows "loading" until its own answer arrives.
  const key = `${attempt}:${token}`;
  const [answer, setAnswer] = useState<{ key: string; state: DataRootState } | null>(null);
  useEffect(() => {
    let live = true;
    const setState = (state: DataRootState) => setAnswer({ key, state });
    void (async () => {
      try {
        // The account first: a later visit's quiet sign-in needs it even when
        // the Drive holds no data root yet.
        const email = await accountEmail(token);
        if (!live) return;
        onAccount(email);
        const data = await readDataRoot(token);
        if (!live) return;
        setState({ kind: "ready", data });
      } catch (e) {
        if (!live) return;
        if (e instanceof SignInEnded) onEnded();
        else if (e instanceof NoDataRoot) setState({ kind: "none", message: e.message });
        else setState({ kind: "error", message: e instanceof DriveError ? e.message : `Reading Drive failed: ${String(e)}` });
      }
    })();
    return () => {
      live = false;
    };
  }, [key, token, onEnded, onAccount]);
  return answer?.key === key ? answer.state : { kind: "loading" };
}
