// A rule's guidance behind an InfoTip: what the rule is, why the figure on
// the screen is what it is, where the figure came from (the FigureTrailTip
// trails of its paths) and the citations. The rule's text is the catalog's
// (src/rules/catalog.ts); the reason is the screen's, worked from the
// estimate it shows. A rule the engine explains itself (the business
// section's) passes its own text in place of the catalog's.

import type { ReactNode } from "react";
import { TrailBlocks, trailedPaths, type TrailCtx } from "./overview/FigureTrailTip";
import { InfoTip } from "./overview/ui";
import type { Citation, Rule } from "../rules/catalog";

export function RuleTip({
  rule,
  why,
  paths = [],
  trails,
  context,
}: {
  rule: Pick<Rule, "title" | "what" | "cites">;
  /** Why the figure is what it is, from the estimate. */
  why?: ReactNode;
  /** The input figures behind it, whose trails the tip shows. */
  paths?: string[];
  trails?: TrailCtx;
  /** Which card the tip belongs to, where the same rule shows on several
   *  (each employer, each property): added to the button's name. */
  context?: string;
}) {
  const trailed = trails ? trailedPaths(paths, trails.provenance) : [];
  return (
    <span className="figure-trail rule-tip" data-rule={rule.title}>
      <InfoTip label={`About ${rule.title}${context ? `, ${context}` : ""}`} wide>
        <span className="rule">
          <span className="rule-title">{rule.title}</span>
          <span className="rule-part">
            <span className="trail-k">What it is</span>
            <span>{rule.what}</span>
          </span>
          {why && (
            <span className="rule-part">
              <span className="trail-k">This figure</span>
              <span>{why}</span>
            </span>
          )}
          {trails && trailed.length > 0 && (
            <span className="rule-part">
              <span className="trail-k">Where it came from</span>
              <span className="rule-trails">
                <TrailBlocks paths={trailed} ctx={trails} />
              </span>
            </span>
          )}
          <span className="rule-part">
            <span className="trail-k">Citation</span>
            <Cites cites={rule.cites} />
          </span>
        </span>
      </InfoTip>
    </span>
  );
}

function Cites({ cites }: { cites: Citation[] }) {
  return (
    <span className="rule-cites prose">
      {cites.map((c, i) => (
        <span key={`${c.text}-${i}`}>
          {i > 0 && "; "}
          {c.url ? (
            <a href={c.url} target="_blank" rel="noreferrer">
              {c.text}
            </a>
          ) : (
            c.text
          )}
        </span>
      ))}
    </span>
  );
}
