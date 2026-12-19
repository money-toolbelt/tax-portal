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
    const on = () => {
      const s = screenIn(location.hash);
      setScreen(s);
      if (isTab(s)) setBase(s);
    };
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return { screen, base };
}

/** Back to the tab under a drill-down, as the back gesture would. */
export const useCloseDrillDown = (base: Tab) =>
  useCallback(() => {
    location.hash = href(base);
  }, [base]);
