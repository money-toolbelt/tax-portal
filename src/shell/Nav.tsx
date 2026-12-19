// The navigation: a bar at the bottom edge on a phone, within thumb reach
// (the three screens reached for most, and More for the rest), and a list
// beside the page on wider screens.

import { ChevronRight, Ellipsis } from "lucide-react";
import { useState } from "react";
import { SCREENS, href, type Screen } from "../routes";
import { ICONS } from "./icons";
import { Sheet } from "./Sheet";

export function SideNav({ screen }: { screen: Screen }) {
  return (
    <nav className="side" aria-label="Screens">
      <ul>
        {SCREENS.map((s) => {
          const Icon = ICONS[s.id];
          return (
            <li key={s.id}>
              <a href={href(s.id)} aria-current={screen === s.id ? "page" : undefined}>
                <Icon size={20} aria-hidden="true" />
                {s.name}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function BottomNav({ screen }: { screen: Screen }) {
  const [more, setMore] = useState(false);
  const rest = SCREENS.filter((s) => !s.primary);
  const inMore = rest.some((s) => s.id === screen);
  return (
    <>
      <nav className="bottom-nav" aria-label="Screens">
        {SCREENS.filter((s) => s.primary).map((s) => {
          const Icon = ICONS[s.id];
          return (
            <a key={s.id} className="nav-item" href={href(s.id)} aria-current={screen === s.id ? "page" : undefined}>
              <span className="nav-icon">
                <Icon size={22} aria-hidden="true" />
              </span>
              {s.name}
            </a>
          );
        })}
        <button
          type="button"
          className={`nav-item${inMore ? " is-current" : ""}`}
          aria-haspopup="dialog"
          aria-expanded={more}
          onClick={() => setMore(true)}
        >
          <span className="nav-icon">
            <Ellipsis size={22} aria-hidden="true" />
          </span>
          More
        </button>
      </nav>
      <Sheet open={more} title="More" onClose={() => setMore(false)}>
        <ul className="rows link-rows">
          {rest.map((s) => {
            const Icon = ICONS[s.id];
            return (
              <li key={s.id} className="row">
                <a
                  className="row-link"
                  href={href(s.id)}
                  aria-current={screen === s.id ? "page" : undefined}
                  onClick={() => setMore(false)}
                >
                  <span className="row-icon">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <span className="row-label">{s.name}</span>
                  <ChevronRight className="chev" size={20} aria-hidden="true" />
                </a>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </>
  );
}
