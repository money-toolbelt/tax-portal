import { useEffect, useState } from "react";
import { DriveError, SignInEnded } from "./http";
import { NoDataRoot, accountEmail, readDataRoot, type DataRoot } from "./root";

export type DataRootState =
  /** Not signed in: nothing to read. */
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ready"; data: DataRoot }
  | { kind: "none"; message: string }
  | { kind: "error"; message: string };

/** Read the data root with `token` (none: nothing is read). `onEnded` is called on a 401; `onAccount` with the account's address. */
export function useDataRoot(
  token: string | null,
  attempt: number,
  onEnded: () => void,
  onAccount: (email: string | null) => void,
): DataRootState {
  // Each answer is kept with the read it answers, so a new token or a retry
  // shows "loading" until its own answer arrives.
  const key = `${attempt}:${token}`;
  const [answer, setAnswer] = useState<{ key: string; state: DataRootState } | null>(null);
  useEffect(() => {
    if (!token) return;
    const stop = new AbortController();
    const live = () => !stop.signal.aborted;
    const setState = (state: DataRootState) => setAnswer({ key, state });
    // The account's address only feeds a later visit's quiet sign-in: it is
    // looked up beside the read, and its failure changes nothing.
    accountEmail(token, { signal: stop.signal }).then(
      (email) => live() && onAccount(email),
      () => {},
    );
    readDataRoot(token, { signal: stop.signal }).then(
      (data) => live() && setState({ kind: "ready", data }),
      (e: unknown) => {
        if (!live()) return;
        if (e instanceof SignInEnded) onEnded();
        else if (e instanceof NoDataRoot) setState({ kind: "none", message: e.message });
        else setState({ kind: "error", message: e instanceof DriveError ? e.message : `Reading Drive failed: ${String(e)}` });
      },
    );
    return () => stop.abort();
  }, [key, token, onEnded, onAccount]);
  if (!token) return { kind: "idle" };
  return answer?.key === key ? answer.state : { kind: "loading" };
}
