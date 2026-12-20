import { useEffect, useRef, useState } from "react";
import { DriveError, SignInEnded } from "./http";
import { NoDataRoot, accountEmail, readDataRoot, type DataRoot } from "./root";

export type DataRootState =
  /** Not signed in: nothing to read. */
  | { kind: "idle" }
  | { kind: "loading" }
  /** `refreshing` while it is read again; `refreshError` when that failed
   *  and `data` is still what the last good read found. */
  | { kind: "ready"; data: DataRoot; refreshing?: boolean; refreshError?: string }
  | { kind: "none"; message: string }
  | { kind: "error"; message: string };

/** Read the data root with `token` (none: nothing is read). `onEnded` is called on a 401; `onAccount` with the account's address. */
export function useDataRoot(
  token: string | null,
  attempt: number,
  onEnded: () => void,
  onAccount: (email: string | null) => void,
): DataRootState {
  // Each answer is kept with the read it answers, so a new token shows
  // "loading" until its own answer arrives. Reading again with the same token
  // (pull to refresh) keeps what was read before on screen meanwhile, and
  // keeps it when the new read fails.
  const key = `${attempt}:${token}`;
  const [answer, setAnswer] = useState<{ key: string; token: string; state: DataRootState } | null>(null);
  const lastGood = useRef<{ token: string; data: DataRoot } | null>(null);
  useEffect(() => {
    if (!token) return;
    const stop = new AbortController();
    const live = () => !stop.signal.aborted;
    const setState = (state: DataRootState) => setAnswer({ key, token, state });
    // The account's address only feeds a later visit's quiet sign-in: it is
    // looked up beside the read, and its failure changes nothing.
    accountEmail(token, { signal: stop.signal }).then(
      (email) => live() && onAccount(email),
      () => {},
    );
    readDataRoot(token, { signal: stop.signal }).then(
      (data) => {
        if (!live()) return;
        lastGood.current = { token, data };
        setState({ kind: "ready", data });
      },
      (e: unknown) => {
        if (!live()) return;
        if (e instanceof SignInEnded) return onEnded();
        if (e instanceof NoDataRoot) return setState({ kind: "none", message: e.message });
        const message = e instanceof DriveError ? e.message : `Reading Drive failed: ${String(e)}`;
        const before = lastGood.current;
        setState(before?.token === token ? { kind: "ready", data: before.data, refreshError: message } : { kind: "error", message });
      },
    );
    return () => stop.abort();
  }, [key, token, onEnded, onAccount]);
  if (!token) return { kind: "idle" };
  if (answer?.key === key) return answer.state;
  if (answer?.token === token && answer.state.kind === "ready") return { kind: "ready", data: answer.state.data, refreshing: true };
  return { kind: "loading" };
}
