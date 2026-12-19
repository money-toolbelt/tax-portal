// The screens, their addresses (#/income) and where each sits in the
// navigation. The overview answers first; the rest are its drill-downs.

import { useCallback, useEffect, useState } from "react";

export const SCREENS = [
  { id: "overview", name: "Overview", primary: true },
  { id: "income", name: "Income", primary: true },
  { id: "payments", name: "Payments", primary: true },
  { id: "gains", name: "Gains", primary: false },
  { id: "deductions", name: "Deductions", primary: false },
  { id: "year", name: "Tax year", primary: false },
  { id: "sources", name: "Sources", primary: false },
] as const;

export type Screen = (typeof SCREENS)[number]["id"];

// Addresses the earlier tabs used, so a saved link still lands.
const OLD: Record<string, Screen> = { estimate: "overview", params: "year", files: "sources" };

export function screenIn(hash: string): Screen {
  const id = hash.replace(/^#\/?/, "");
  return SCREENS.find((s) => s.id === id)?.id ?? OLD[id] ?? "overview";
}

export const href = (s: Screen) => (s === "overview" ? "#/" : `#/${s}`);

export function useScreen(): [Screen, (s: Screen) => void] {
  const [screen, setScreen] = useState<Screen>(() => screenIn(location.hash));
  useEffect(() => {
    const on = () => setScreen(screenIn(location.hash));
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  const go = useCallback((s: Screen) => {
    location.hash = href(s);
  }, []);
  return [screen, go];
}
