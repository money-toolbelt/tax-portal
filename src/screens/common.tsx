// What every screen shares: its heading, and what it shows when there is no
// estimate to read.

import { Calculator, ChevronLeft, FileQuestion, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { State } from "../components/ui";
import type { EstimateState } from "../estimate/compute";
import { day } from "../estimate/summary";
import { href } from "../routes";
import type { Estimate } from "../types";

export function PageHead({ title, overline, back = true }: { title: string; overline?: string; back?: boolean }) {
  return (
    <header className="page-head">
      {back && (
        <a className="back" href={href("overview")}>
          <ChevronLeft size={18} aria-hidden="true" />
          Overview
        </a>
      )}
      {overline && <p className="overline">{overline}</p>}
      <h1>{title}</h1>
    </header>
  );
}

/** "2026 federal estimate, as of Dec 14, 2026". */
export const asOfLine = (est: Estimate) => `${est.tax_year} federal estimate, as of ${day(est.as_of)}`;

/** The screen's body when the estimate is there, else the state that explains why not. */
export function WithEstimate({ estimate, children }: { estimate: EstimateState; children: (est: Estimate) => ReactNode }) {
  switch (estimate.kind) {
    case "ok":
      return <>{children(estimate.est)}</>;
    case "no-scenario":
      return (
        <State icon={<FileQuestion size={22} />} title="No scenario yet">
          <p>
            The estimate is computed from <code>estimates/&lt;year&gt;-scenario.json</code> in the data root, and there
            is none. <code>taxc</code> writes it.
          </p>
        </State>
      );
    case "not-ready":
      return (
        <State
          icon={<Calculator size={22} />}
          title={`The ${estimate.year} estimate is not in this build yet`}
          action={
            <a className="btn" href={href("sources")}>
              See the inputs
            </a>
          }
        >
          <p>
            This build's engine (tax-wasm {estimate.engineVersion}) does not compute estimates yet. The scenario it will
            compute from is on the Sources screen.
          </p>
        </State>
      );
    case "error":
      return (
        <State icon={<TriangleAlert size={22} />} tone="error" title="The engine could not compute the estimate">
          <p>{estimate.message}</p>
        </State>
      );
  }
}
