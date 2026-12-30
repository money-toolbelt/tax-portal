// More: the drill-downs that have no tab of their own, and the account.

import { DRILL_DOWNS, href } from "../routes";
import { ChevronRight, ICONS, Person } from "../shell/icons";
import { PageHead } from "./common";

const HINTS: Record<string, string> = {
  wages: "W-2 pay and what was withheld",
  gains: "Gains by brokerage, wash sales and splits",
  business: "Schedule C: costs, depreciation, SE tax",
  rental: "Schedule E and the passive loss limit",
  deductions: "Standard, itemized and credits",
  year: "Rates, brackets and limits",
  sources: "Files and how fresh they are",
  documents: "Tax Docs, each opening in Drive",
};

export function More({ onAccount }: { onAccount: () => void }) {
  return (
    <>
      <PageHead title="More" />
      <ul className="group">
        {DRILL_DOWNS.map((s) => {
          const Icon = ICONS[s.id];
          return (
            <li key={s.id}>
              <a className="row-link" href={href(s.id)}>
                <span className="row-icon">
                  <Icon size={18} />
                </span>
                <span className="row-label">
                  {s.name}
                  <small>{HINTS[s.id]}</small>
                </span>
                <ChevronRight className="chev" size={18} />
              </a>
            </li>
          );
        })}
      </ul>
      <ul className="group">
        <li>
          <button type="button" className="row-link" onClick={onAccount}>
            <span className="row-icon">
              <Person size={18} />
            </span>
            <span className="row-label">
              Account and privacy
              <small>Sign-in, whose data is showing, the engine</small>
            </span>
            <ChevronRight className="chev" size={18} />
          </button>
        </li>
      </ul>
    </>
  );
}
