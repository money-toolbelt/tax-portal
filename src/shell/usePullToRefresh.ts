// Pull down from the top of the page to read the data root again, as in a
// native app. Only touch starts it, only at the very top and outside a sheet,
// and only a release past the threshold refreshes; a cancelled touch never
// does. Anything else scrolls as usual. "Read my Drive again", in the account
// sheet, does the same without a gesture.

import { useEffect, useRef, useState } from "react";

export const PULL_PX = 72;

/** How far the indicator has been pulled, in CSS pixels (0 when idle). */
export function usePullToRefresh(enabled: boolean, onRefresh: () => void): number {
  const [pull, setPull] = useState(0);
  const start = useRef<number | null>(null);
  const distance = useRef(0);
  const refresh = useRef(onRefresh);
  useEffect(() => {
    refresh.current = onRefresh;
  });
  useEffect(() => {
    if (!enabled) return;
    const reset = () => {
      start.current = null;
      distance.current = 0;
      setPull(0);
    };
    const down = (e: TouchEvent) => {
      if (scrollY > 0 || (e.target as Element | null)?.closest?.("dialog")) return;
      start.current = e.touches[0]?.clientY ?? null;
    };
    const move = (e: TouchEvent) => {
      if (start.current === null) return;
      const dy = (e.touches[0]?.clientY ?? 0) - start.current;
      // Resistance, as a native list has: the indicator moves at half speed.
      distance.current = dy > 0 ? Math.min(dy / 2, PULL_PX * 1.4) : 0;
      setPull(distance.current);
    };
    const up = () => {
      if (start.current === null) return;
      const go = distance.current >= PULL_PX;
      reset();
      if (go) refresh.current();
    };
    const cancel = () => {
      if (start.current !== null) reset();
    };
    addEventListener("touchstart", down, { passive: true });
    addEventListener("touchmove", move, { passive: true });
    addEventListener("touchend", up);
    addEventListener("touchcancel", cancel);
    return () => {
      removeEventListener("touchstart", down);
      removeEventListener("touchmove", move);
      removeEventListener("touchend", up);
      removeEventListener("touchcancel", cancel);
      reset();
    };
  }, [enabled]);
  return enabled ? pull : 0;
}
