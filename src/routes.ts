// The screens and their addresses (#/income). Four are tabs in the bar at
// the bottom edge (the overview first); the rest are drill-downs that slide
// up as a sheet over the tab they were opened from.

import { useCallback, useEffect, useState } from "react";

export const SCREENS = [
  { id: "overview", name: "Overview", kind: "tab" },
  { id: "income", name: "Income", kind: "tab" },
  { id: "payments", name: "Payments", kind: "tab" },
  { id: "more", name: "More", kind: "tab" },
  { id: "gains", name: "Gains", kind: "sheet" },
  { id: "deductions", name: "Deductions", kind: "sheet" },
  { id: "year", name: "Tax year", kind: "sheet" },
  { id: "sources", name: "Sources", kind: "sheet" },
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

// How many drill-down entries this tab's history holds above the tab, kept
// in each entry's history state: 1 for a drill-down opened from the tab, 2
// for one opened from that drill-down (the side list on a wide screen). 0
// marks a chain that began at an address opened directly, with no tab entry
// under it. Closing goes back that many entries (or, for 0, replaces the
// entry with the tab's), so Back afterwards does not reopen the sheet.
type DrillState = { drillDepth?: number } | null;
const depthOf = (): number | undefined => (history.state as DrillState)?.drillDepth;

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
    if (!isTab(last) && depthOf() === undefined) history.replaceState({ drillDepth: 0 }, "");
    let lastDepth = depthOf();
    const on = () => {
      const s = screenIn(location.hash);
      // A new entry has no state yet; one gone back or forward to keeps its own.
      if (!isTab(s) && depthOf() === undefined) {
        const drillDepth = isTab(last) ? 1 : lastDepth ? lastDepth + 1 : 0;
        history.replaceState({ drillDepth }, "");
      }
      lastDepth = depthOf();
      last = s;
      setScreen(s);
      if (isTab(s)) setBase(s);
    };
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return { screen, base };
}

/**
 * Close the drill-down over `base`: back through the entries that opened it,
 * or, when its address was opened directly, replace it with the tab's.
 */
export const useCloseDrillDown = (base: Tab) =>
  useCallback(() => {
    const depth = depthOf() ?? 0;
    if (depth > 0) history.go(-depth);
    else location.replace(href(base));
  }, [base]);
