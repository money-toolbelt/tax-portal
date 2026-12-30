// The screens and their addresses (#/income). Four are tabs in the bar at
// the bottom edge (the overview first); the rest are drill-downs: below
// 900 px a sheet over the tab they were opened from, from 900 px a page of
// their own.

import { useCallback, useEffect, useState } from "react";

export const SCREENS = [
  { id: "overview", name: "Overview", kind: "tab" },
  { id: "income", name: "Income", kind: "tab" },
  { id: "payments", name: "Payments", kind: "tab" },
  { id: "more", name: "More", kind: "tab" },
  { id: "wages", name: "Wages", kind: "sheet" },
  { id: "gains", name: "Trading", kind: "sheet" },
  { id: "business", name: "Small business", kind: "sheet" },
  { id: "rental", name: "Rental", kind: "sheet" },
  { id: "deductions", name: "Deductions", kind: "sheet" },
  { id: "year", name: "Tax year", kind: "sheet" },
  { id: "sources", name: "Sources", kind: "sheet" },
  { id: "documents", name: "Documents", kind: "sheet" },
] as const;

export type Screen = (typeof SCREENS)[number]["id"];
export type Tab = Extract<(typeof SCREENS)[number], { kind: "tab" }>["id"];

export const TABS = SCREENS.filter((s) => s.kind === "tab");
export const DRILL_DOWNS = SCREENS.filter((s) => s.kind === "sheet");
export const isTab = (s: Screen): s is Tab => SCREENS.some((x) => x.id === s && x.kind === "tab");
export const nameOf = (s: Screen) => SCREENS.find((x) => x.id === s)?.name ?? "";

// Addresses the earlier tabs used, so a saved link still lands.
const OLD: Record<string, Screen> = { estimate: "overview", params: "year", files: "sources" };

export function screenIn(hash: string): Screen {
  const id = hash.replace(/^#\/?/, "");
  return SCREENS.find((s) => s.id === id)?.id ?? OLD[id] ?? "overview";
}

export const href = (s: Screen) => (s === "overview" ? "#/" : `#/${s}`);

// Each drill-down entry records in its history state how many drill-down
// entries lie between it and the tab under it (itself included): 1 for one
// opened from the tab, 2 for one opened from that drill-down. `direct` marks
// a chain that began at a drill-down address opened directly, with no tab
// entry under it; its first entry counts 0. Closing goes back to the tab
// (or, for a direct chain, back to its first entry, which then becomes the
// tab's address), so Back afterwards never reopens a drill-down.
type DrillState = { drillDepth?: number; direct?: boolean } | null;
const drillState = (): DrillState => history.state as DrillState;
// A direct chain's close goes back first, then replaces where it lands.
let replaceWith: string | null = null;

/**
 * The screen the address names, and the tab under it: for a tab, itself; for
 * a drill-down, the tab it was opened from (the overview when the address
 * was opened directly).
 */
export function useScreen(): { screen: Screen; base: Tab } {
  const [screen, setScreen] = useState<Screen>(() => screenIn(location.hash));
  const [base, setBase] = useState<Tab>(() => {
    const s = screenIn(location.hash);
    return isTab(s) ? s : "overview";
  });
  useEffect(() => {
    let last = screenIn(location.hash);
    if (!isTab(last) && drillState()?.drillDepth === undefined) history.replaceState({ drillDepth: 0, direct: true }, "");
    let lastState = drillState();
    // A direct chain's close lands back on its first entry, then makes it
    // the tab's. On popstate, which the traversal always fires (a hashchange
    // does not when that entry has the same address as the one left).
    const landed = () => {
      if (replaceWith === null) return;
      const to = replaceWith;
      replaceWith = null;
      location.replace(to);
    };
    const on = () => {
      const s = screenIn(location.hash);
      // A new entry has no state yet; one gone back or forward to keeps its own.
      if (!isTab(s) && drillState()?.drillDepth === undefined) {
        const next = isTab(last)
          ? { drillDepth: 1, direct: false }
          : { drillDepth: (lastState?.drillDepth ?? 0) + 1, direct: lastState?.direct ?? true };
        history.replaceState(next, "");
      }
      lastState = drillState();
      last = s;
      setScreen(s);
      if (isTab(s)) setBase(s);
    };
    addEventListener("popstate", landed);
    addEventListener("hashchange", on);
    return () => {
      removeEventListener("popstate", landed);
      removeEventListener("hashchange", on);
    };
  }, []);
  return { screen, base };
}

/**
 * Close the drill-down over `base`: back through the entries that opened it
 * and, for a chain opened directly, replace its first entry with the tab's.
 */
export const useCloseDrillDown = (base: Tab) =>
  useCallback(() => {
    const { drillDepth = 0, direct = true } = drillState() ?? {};
    if (!direct && drillDepth > 0) return history.go(-drillDepth);
    if (drillDepth === 0) return location.replace(href(base));
    replaceWith = href(base);
    history.go(-drillDepth);
  }, [base]);
