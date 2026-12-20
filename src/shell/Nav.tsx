// The navigation: a tab bar at the bottom edge on a phone, within thumb
// reach, and a list beside the page on a wide screen. The drill-downs are
// reached from the screens (and from More on a phone).

import { DRILL_DOWNS, SCREENS, TABS, href, type Screen, type Tab } from "../routes";
import { ICONS } from "./icons";

export function SideNav({ screen, base }: { screen: Screen; base: Tab }) {
  const list = (items: readonly (typeof SCREENS)[number][]) => (
    <ul>
      {items.map((s) => {
        const Icon = ICONS[s.id];
        const current = screen === s.id || (s.id === base && screen === base);
        return (
          <li key={s.id}>
            <a href={href(s.id)} aria-current={current ? "page" : undefined}>
              <Icon size={18} />
              {s.name}
            </a>
          </li>
        );
      })}
    </ul>
  );
  return (
    <nav className="side" aria-label="Screens">
      {list(TABS.filter((t) => t.id !== "more"))}
      <p className="side-label">Details</p>
      {list(DRILL_DOWNS)}
    </nav>
  );
}

export function TabBar({ base }: { base: Tab }) {
  return (
    <nav className="tabbar" aria-label="Tabs">
      {TABS.map((s) => {
        const Icon = ICONS[s.id];
        return (
          <a key={s.id} className="tab" href={href(s.id)} aria-current={base === s.id ? "page" : undefined}>
            <Icon size={23} />
            <span>{s.name}</span>
          </a>
        );
      })}
    </nav>
  );
}
