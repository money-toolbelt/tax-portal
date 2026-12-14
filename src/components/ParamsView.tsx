import { useState } from "react";
import { isBlock, type Engine, type ParamBlock } from "../engine/engine";
import { Notice, Pill, Section } from "./ui";
import { Cited, Value, label } from "./Value";

/** The engine's tax-year parameters: each value with its citation and whether it is confirmed. */
export function ParamsView({ engine, initialYear }: { engine: Engine; initialYear?: number }) {
  const latest = engine.years[engine.years.length - 1];
  const [year, setYear] = useState(initialYear && engine.years.includes(initialYear) ? initialYear : latest);
  const [pendingOnly, setPendingOnly] = useState(false);
  if (year === undefined) return <Notice title="This engine carries no tax-year parameters." />;

  let file: ReturnType<Engine["params"]>;
  try {
    file = engine.params(year);
  } catch (e) {
    return <Notice title={`No parameters for ${year}`}>{String(e)}</Notice>;
  }
  const blocks = Object.entries(file).filter((e): e is [string, ParamBlock] => isBlock(e[1]));
  const pending = blocks.filter(([, b]) => b.confidence !== "confirmed");
  const shown = pendingOnly ? pending : blocks;

  return (
    <Section
      title={`Tax year ${year} parameters`}
      aside={
        <span className="muted">
          {blocks.length} values: {blocks.length - pending.length} confirmed, {pending.length} pending
        </span>
      }
    >
      <div className="toolbar">
        <label>
          Tax year{" "}
          <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {engine.years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <label>
          <input type="checkbox" checked={pendingOnly} onChange={(e) => setPendingOnly(e.target.checked)} /> Pending only
        </label>
      </div>
      {file.note && <p className="muted small">{String(file.note)}</p>}
      <div className="params">
        {shown.map(([key, b]) => (
          <details key={key} className="param">
            <summary>
              <span className="param-name">{label(key)}</span>
              <Pill tone={b.confidence === "confirmed" ? "ok" : "warn"}>{b.confidence}</Pill>
            </summary>
            <div className="param-value">
              <Value value={b.value} />
            </div>
            <p className="small">
              <span className="muted">Source: </span>
              <Cited text={b.source} />
            </p>
            {b.note && <p className="small muted">{b.note}</p>}
          </details>
        ))}
      </div>
    </Section>
  );
}
