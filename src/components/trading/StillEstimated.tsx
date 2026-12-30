// What is still estimated on the Trading screen: everything until the
// 1099-Bs arrive, and the sales the captured trades could not settle.

import { RuleTip } from "../RuleTip";
import { day } from "../../estimate/summary";
import { RULES } from "../../rules/catalog";
import { stillEstimated } from "../../rules/why";
import type { Estimate } from "../../types";

export function StillEstimated({ est }: { est: Estimate }) {
  const { due, before, from, open } = stillEstimated(est);
  return (
    <div className={`callout${before ? " callout-warn" : ""} estimated`} data-testid="trading-estimated">
      <p className="estimated-head">
        <b>{before ? "Estimated until the 1099-Bs arrive" : "Check these against the 1099-Bs"}</b>
        <RuleTip
          rule={RULES.form1099b}
          why={
            before
              ? `As of ${day(est.as_of)}, worked out from ${from}. The 1099-Bs are due by ${day(due)}.`
              : `The 1099-Bs were due by ${day(due)}. Where one differs, the 1099-B is what the return uses.`
          }
        />
      </p>
      <p>
        {before
          ? `These figures are worked out from ${from}. Each brokerage sends Form 1099-B by ${day(due)}; its proceeds, basis and wash sales are what the return uses, and they can differ.`
          : `The 1099-Bs were due by ${day(due)}. Where one differs from these figures, the 1099-B is what the return uses.`}
      </p>
      {open.length > 0 && (
        <ul className="estimated-open" aria-label="Not settled yet">
          {open.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
