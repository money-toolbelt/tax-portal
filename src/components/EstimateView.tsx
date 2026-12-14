import { useMemo } from "react";
import { today, type Engine } from "../engine/engine";
import { checkFiles, scenarioYears } from "../schemas";
import { Notice, Section } from "./ui";
import { Value } from "./Value";

/** The estimate for the newest scenario in the data root, or what stands in its way. */
export function EstimateView({ engine, files }: { engine: Engine; files: Record<string, string> }) {
  const year = scenarioYears(files)[0];
  const asOf = today();
  const result = useMemo(() => (year === undefined ? null : engine.estimate(files, year, asOf)), [engine, files, year, asOf]);
  if (year === undefined || result === null) {
    return (
      <Notice title="No scenario yet">
        <p>
          The estimate is computed from <code>estimates/&lt;year&gt;-scenario.json</code> in the data root, and there
          is none.
        </p>
      </Notice>
    );
  }
  const path = `estimates/${year}-scenario.json`;
  const problems = checkFiles({ [path]: files[path] as string })[path] ?? [];
  let scenario: unknown = null;
  try {
    scenario = JSON.parse(files[path] as string);
  } catch {
    // checkFiles has said so.
  }

  return (
    <>
      {problems.length > 0 && (
        <Notice title={`${path} does not match its schema`}>
          <ul>
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Notice>
      )}
      {result.kind === "not-ready" && (
        <Notice title={`The ${year} estimate is not in this build yet`}>
          <p>
            This build's engine (tax-wasm {result.engineVersion}) does not compute estimates yet. The inputs it will
            compute from are below.
          </p>
        </Notice>
      )}
      {result.kind === "error" && (
        <Notice title="The engine could not compute the estimate">
          <p>{result.message}</p>
        </Notice>
      )}
      {result.kind === "ok" && <EstimateSummary estimate={result.estimate} />}
      {scenario !== null && (
        <Section title={`Scenario inputs, ${year}`} aside={<code className="muted">{path}</code>}>
          <Value value={scenario} />
        </Section>
      )}
    </>
  );
}

function EstimateSummary({ estimate }: { estimate: import("../types").Estimate }) {
  return (
    <Section title={`Estimate, ${estimate.tax_year}`} aside={<span className="muted">as of {estimate.as_of}</span>}>
      <Value value={{ total_tax: estimate.total_tax?.amount, balance: estimate.balance?.amount?.amount }} />
    </Section>
  );
}
