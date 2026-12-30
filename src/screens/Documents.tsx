// Documents: each document of Tax Docs, from the index taxc keeps in the data
// root, grouped by year, then the inbox, then the rest. A tap opens it in
// Google Drive under the person's own sign-in; the portal never reads a
// document's bytes (decision D1). When the index is out of date the screen
// says why, by taxc's rule.

import { useState } from "react";
import type { Workspace } from "../App";
import { State } from "../components/ui";
import { DOCS_INDEX_FILE, STALE_WORDS, groupDocs, readIndex, staleReason, type DocEntry } from "../docs/index";
import { DEMO_AS_OF } from "../demo";
import { day } from "../estimate/summary";
import { Alert, Document, External } from "../shell/icons";
import { PageHead } from "./common";
import { entitiesIn } from "../estimate/registry";

/** The moment the demo is read as of: its index is current then. */
const DEMO_NOW = Date.parse(`${DEMO_AS_OF}T12:00:00Z`);

export function Documents({ workspace, now: given }: { workspace: Workspace; now?: number }) {
  // The moment the screen opened: the staleness reads against it.
  const [opened] = useState(Date.now);
  const now = given ?? opened;
  const demo = workspace.source === "demo";
  const read = readIndex(workspace.files);
  const overline = demo ? "The demo household" : "Tax Docs, linked in Google Drive";
  const head = <PageHead title="Documents" overline={overline} />;

  if (read.kind === "none") {
    return (
      <>
        {head}
        <State icon={<Document size={22} />} title="No documents index yet">
          <p>
            <code>taxc docs index</code> on your Mac lists Tax Docs into <code>{DOCS_INDEX_FILE}</code> in the data root,
            and this screen links each document from it.
          </p>
        </State>
      </>
    );
  }
  if (read.kind === "unreadable") {
    return (
      <>
        {head}
        <State icon={<Alert size={22} />} tone="error" title="The documents index does not read">
          <p>{read.problem}. Run <code>taxc docs index</code> on your Mac to write it again.</p>
        </State>
      </>
    );
  }

  const { index } = read;
  const entitiesMd5 = workspace.meta["entities.json"]?.md5Checksum ?? null;
  const reason = staleReason(index.raw, demo ? DEMO_NOW : now, entitiesMd5);
  const names = new Map<string, string>();
  for (const e of entitiesIn(workspace.files) ?? []) if (e.id) names.set(e.id, e.name ?? e.id);
  const groups = groupDocs(index.documents);
  const count = index.documents.length;
  const made = [
    `${count} document${count === 1 ? "" : "s"}`,
    index.generated_at && `indexed ${day(index.generated_at)}`,
    !reason && index.stale_after && `current until ${day(index.stale_after)}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      {head}
      {reason && (
        <div className="callout callout-warn doc-stale" role="status" data-reason={reason}>
          <Alert size={18} />
          <p>
            <strong>This list may be out of date.</strong> {STALE_WORDS[reason]} Run <code>taxc docs index</code> on your
            Mac to refresh it.
          </p>
        </div>
      )}
      <p className="muted small" data-testid="docs-summary">
        {made}. {demo ? "The demo's documents are invented and open nothing." : "Each opens in Google Drive."}
      </p>
      {groups.map((g) => (
        <section key={g.key} className="doc-group" aria-labelledby={`docs-${g.key}`}>
          <h2 className="group-title" id={`docs-${g.key}`}>
            {g.title} <span className="muted">· {g.docs.length}</span>
          </h2>
          <ul className="group">
            {g.docs.map((d) => (
              <DocRow key={d.id} doc={d} names={names} demo={demo} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function DocRow({ doc, names, demo }: { doc: DocEntry; names: Map<string, string>; demo: boolean }) {
  const claimed = doc.entities.map((id) => names.get(id) ?? id);
  const hint = [claimed.join(", "), doc.forms.join(", ")].filter(Boolean).join(" · ") || "Not matched to a source";
  // The folders above it, when it sits deeper than its group's own folder.
  const folder = doc.path.split("/").slice(doc.place === "other" ? 0 : 1, -1).join("/");
  const label = (
    <span className="row-label">
      {doc.name}
      <small>
        {folder && <>{folder} · </>}
        {hint}
      </small>
    </span>
  );
  return (
    <li>
      {demo ? (
        <div className="row-link doc-demo">{label}</div>
      ) : (
        <a className="row-link" href={doc.link} target="_blank" rel="noopener noreferrer">
          {label}
          <span className="sr-only"> (opens in Google Drive)</span>
          <External className="chev" size={18} />
        </a>
      )}
    </li>
  );
}
