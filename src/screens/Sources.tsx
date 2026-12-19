// Sources: who the household's figures come from, every file in the data
// root and how fresh it is, where each input figure came from, the scenario
// the estimate is computed from, and the engine that computed it.

import { Clock, FileWarning } from "lucide-react";
import type { Workspace } from "../App";
import { InputFigures, Row, SyncedNote } from "../components/overview/panels";
import { Section } from "../components/overview/ui";
import "../components/overview/overview.css";
import { State, ageDays, ago, bytes } from "../components/ui";
import { Value } from "../components/Value";
import type { FileMeta } from "../drive/root";
import type { Engine } from "../engine/engine";
import { scenarioIn, type EstimateState } from "../estimate/compute";
import { PageHead } from "./common";

/** A file older than this many days is marked as getting old. */
export const STALE_DAYS = 30;

interface Entity {
  id?: string;
  name?: string;
  kind?: string;
  expected_forms?: string[];
  status?: string;
}

function entitiesIn(files: Record<string, string>): Entity[] | null {
  const text = files["entities.json"];
  if (text === undefined) return null;
  try {
    const v = JSON.parse(text) as { entities?: unknown };
    return Array.isArray(v.entities) ? (v.entities as Entity[]) : [];
  } catch {
    return [];
  }
}

const KINDS: Record<string, string> = { employer: "Employer", brokerage: "Brokerage", bank: "Bank" };
const kindLabel = (k?: string) => (k ? (KINDS[k] ?? k.charAt(0).toUpperCase() + k.slice(1).replaceAll("-", " ")) : "Source");

export function Sources({ workspace, engine, estimate }: { workspace: Workspace; engine: Engine | null; estimate: EstimateState | null }) {
  const entities = entitiesIn(workspace.files);
  const scenario = scenarioIn(workspace.files);
  const est = estimate?.kind === "ok" ? estimate.est : null;
  const trails = { provenance: est?.provenance, decisions: undefined, focus: null };
  const paths = Object.keys(workspace.meta).sort();
  return (
    <>
      <PageHead title="Sources" overline={workspace.source === "demo" ? "The demo household" : "Your data root in Google Drive"} />

      <Section title="Where the figures come from" subtitle="The employers, brokerages and banks the collector reads">
        {entities === null || entities.length === 0 ? (
          <p className="muted">
            No sources yet. <code>entities.json</code> in the data root lists them.
          </p>
        ) : (
          <ul className="rows">
            {entities.map((e, i) => (
              <Row
                key={e.id ?? i}
                label={e.name ?? e.id ?? "Unnamed"}
                hint={[kindLabel(e.kind), (e.expected_forms ?? []).join(", ")].filter(Boolean).join(" · ")}
                value={<span className={`pill ${e.status === "active" ? "pill-ok" : ""}`}>{e.status ?? "unknown"}</span>}
              />
            ))}
          </ul>
        )}
      </Section>

      <Section
        title="Files"
        subtitle={`${paths.length} file${paths.length === 1 ? "" : "s"}, ${Object.keys(workspace.files).length} read by the engine. A file older than ${STALE_DAYS} days says so.`}
      >
        <ul className="rows" aria-label="Files in the data root">
          {paths.map((p) => (
            <FileRow key={p} path={p} meta={workspace.meta[p] as FileMeta} read={p in workspace.files} />
          ))}
        </ul>
      </Section>

      {(est?.pulled || Object.values(est?.provenance ?? {}).some((t) => t.kind !== "none")) && (
        <Section title="Figure trails" subtitle="Where each input figure came from">
          <SyncedNote pulled={est?.pulled} />
          <InputFigures trails={trails} />
        </Section>
      )}

      {scenario && (
        <Section title={`Scenario, ${scenario.path.match(/\d{4}/)?.[0] ?? ""}`} subtitle="The inputs the estimate is computed from">
          {scenario.problems.length > 0 && (
            <State icon={<FileWarning size={22} />} tone="attention" title={`${scenario.path} does not match its schema`}>
              <ul className="note-list">
                {scenario.problems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </State>
          )}
          {scenario.value !== null && (
            <details className="fold">
              <summary>Scenario inputs</summary>
              <div className="fold-body">
                <Value value={scenario.value} />
              </div>
            </details>
          )}
        </Section>
      )}

      {engine && (
        <Section title="Engine" subtitle="Everything is computed in this page">
          <ul className="rows">
            <Row label="tax-wasm" value={engine.version} />
            <Row
              label="tax-engine"
              value={
                <a href={`https://github.com/money-toolbelt/tax-engine/tree/${__ENGINE_COMMIT__}`} className="btn btn-ghost">
                  {__ENGINE_COMMIT__.slice(0, 7)}
                </a>
              }
            />
            <Row label="Rust" value={__ENGINE_RUST__} />
            {estimate?.kind === "ok" && estimate.precomputed && (
              <Row label="Estimate" value="Computed ahead of time" hint="This build's engine does not compute estimates yet" />
            )}
          </ul>
        </Section>
      )}
    </>
  );
}

function FileRow({ path, meta, read }: { path: string; meta: FileMeta; read: boolean }) {
  const age = ageDays(meta.modifiedTime);
  const stale = age !== null && age > STALE_DAYS;
  return (
    <Row
      label={<code>{path}</code>}
      hint={[bytes(meta.size), read ? "Read by the engine" : "Listed, not read"].filter(Boolean).join(" · ")}
      value={
        meta.modifiedTime ? (
          <span className={stale ? "attention" : undefined}>
            Updated {ago(meta.modifiedTime)}
            {stale && (
              <>
                <br />
                <span className="stale">
                  <Clock size={14} aria-hidden="true" /> Over {STALE_DAYS} days old
                </span>
              </>
            )}
          </span>
        ) : (
          <span className="muted">No date</span>
        )
      }
    />
  );
}
