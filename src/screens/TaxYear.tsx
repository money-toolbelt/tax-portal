// The tax year's parameters, as the engine carries them: each value with its
// citation and whether it is confirmed.

import { Calendar } from "../shell/icons";
import { useState } from "react";
import { State } from "../components/ui";
import { Cited, Value, label } from "../components/Value";
import { isBlock, type Engine, type ParamBlock } from "../engine/engine";
import { PageHead } from "./common";

export function TaxYear({ engine, initialYear = new Date().getFullYear() }: { engine: Engine; initialYear?: number }) {
  const latest = engine.years[engine.years.length - 1];
  const [year, setYear] = useState(engine.years.includes(initialYear) ? initialYear : latest);
  const [pendingOnly, setPendingOnly] = useState(false);
  if (year === undefined) {
    return (
      <>
        <PageHead title="Tax year" />
        <State icon={<Calendar size={22} />} title="This engine carries no tax-year parameters" />
      </>
    );
  }

  let file: ReturnType<Engine["params"]>;
  try {
    file = engine.params(year);
  } catch (e) {
    return (
      <>
        <PageHead title="Tax year" />
        <State icon={<Calendar size={22} />} tone="error" title={`No parameters for ${year}`}>
          <p>{String(e)}</p>
        </State>
      </>
    );
  }
  const blocks = Object.entries(file).filter((e): e is [string, ParamBlock] => isBlock(e[1]));
  const pending = blocks.filter(([, b]) => b.confidence !== "confirmed");
  const shown = pendingOnly ? pending : blocks;

  return (
    <>
      <PageHead title={`Tax year ${year}`} overline="Rates, brackets and limits" />
      <section className="card" aria-label="Which year">
        <div className="chips" role="group" aria-label="Tax year">
          {engine.years.map((y) => (
            <button key={y} type="button" className="chip" aria-pressed={y === year} onClick={() => setYear(y)}>
              {y}
            </button>
          ))}
        </div>
        <p className="muted small">
          {blocks.length} values: {blocks.length - pending.length} confirmed, {pending.length} pending.
        </p>
        <div className="chips">
          <button type="button" className="chip" aria-pressed={pendingOnly} onClick={() => setPendingOnly((p) => !p)}>
            Pending only
          </button>
        </div>
      </section>
      <section className="card" aria-label={`Tax year ${year} parameters`}>
        {file.note && (
          <details className="fold">
            <summary>About these values</summary>
            <p className="prose fold-body">{String(file.note)}</p>
          </details>
        )}
        {shown.length === 0 && <p className="muted">Every value for {year} is confirmed.</p>}
        <div className="params">
          {shown.map(([key, b]) => (
            <details key={key} className="fold param">
              <summary>
                <span>{label(key)}</span>
                <span className={`pill ${b.confidence === "confirmed" ? "pill-ok" : "pill-warn"}`}>{b.confidence}</span>
              </summary>
              <div className="fold-body">
                <div className="param-value">
                  <Value value={b.value} />
                </div>
                <p className="prose">
                  Source: <Cited text={b.source} />
                </p>
                {b.note && <p className="prose">{b.note}</p>}
              </div>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
