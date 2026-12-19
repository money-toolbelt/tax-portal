// Show any JSON value from a parameter or data file: scalars as text, lists
// of records as tables, records as label/value rows.

import { Fragment, type ReactNode } from "react";

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

// Abbreviations the data contract writes in lower case.
const UPPER = new Set(["mfj", "mfs", "hoh", "agi", "magi", "salt", "niit", "amt", "hsa", "ira", "ctc", "ytd", "fica", "ma", "irs", "401k"]);

/** "standard_deduction" -> "Standard deduction"; "medical_agi_floor" -> "Medical AGI floor". */
export function label(key: string): string {
  const words = key.split("_").map((w) => (UPPER.has(w) ? w.toUpperCase() : w));
  const first = words[0] ?? "";
  words[0] = first.charAt(0).toUpperCase() + first.slice(1);
  return words.join(" ");
}

/**
 * Amounts in the data contract are strings: whole ones of 1,000 or more get
 * separators. JSON numbers (years, counts) and everything else are shown as
 * written.
 */
export function scalar(v: unknown): string {
  if (v === null) return "none";
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (typeof v === "string" && /^-?\d{4,}$/.test(v)) return Number(v).toLocaleString("en-US");
  return String(v);
}

export function Value({ value }: { value: unknown }): ReactNode {
  if (Array.isArray(value)) {
    if (value.every(isRecord) && value.length) {
      const cols = [...new Set(value.flatMap((r) => Object.keys(r)))];
      return (
        <table role="table" className="table stack">
          <thead role="rowgroup">
            <tr role="row">
              {cols.map((c) => (
                <th role="columnheader" key={c} scope="col">
                  {label(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {value.map((r, i) => (
              <tr role="row" key={i}>
                {cols.map((c, j) => (
                  <td role="cell" key={c} data-label={j === 0 ? undefined : label(c)}>
                    {j === 0 && <span className="sr-only">{label(c)}: </span>}
                    <Value value={r[c]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    }
    return <>{value.map(scalar).join(", ")}</>;
  }
  if (isRecord(value)) {
    return (
      <dl className="kv">
        {Object.entries(value).map(([k, v]) => (
          <Fragment key={k}>
            <dt>{label(k)}</dt>
            <dd>
              <Value value={v} />
            </dd>
          </Fragment>
        ))}
      </dl>
    );
  }
  return <>{scalar(value)}</>;
}

/** A citation with any URLs in it as links. */
export function Cited({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s)]+)/g);
  return (
    <>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} rel="noreferrer noopener" target="_blank">
            {p}
          </a>
        ) : (
          p
        ),
      )}
    </>
  );
}
