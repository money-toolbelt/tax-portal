// The pull-to-refresh indicator: a small round button-like disc that follows
// the finger down from under the top bar. It holds the gesture's state itself,
// so a pull re-renders only this, and it moves by transform, so the page
// under it does not reflow.

import { Refresh } from "./icons";
import { PULL_PX, usePullToRefresh } from "./usePullToRefresh";

export function PullToRefresh({ enabled, onRefresh }: { enabled: boolean; onRefresh: () => void }) {
  const pull = usePullToRefresh(enabled, onRefresh);
  if (pull <= 0) return null;
  return (
    <div
      className={`ptr${pull >= PULL_PX ? " ptr-ready" : ""}`}
      style={{ transform: `translate(-50%, ${pull}px)`, opacity: Math.min(1, pull / (PULL_PX / 2)) }}
      aria-hidden="true"
    >
      <Refresh size={18} style={{ transform: `rotate(${(pull / PULL_PX) * 270}deg)` }} />
    </div>
  );
}
