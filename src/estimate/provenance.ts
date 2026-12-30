// Reading a figure's trail (`provenance[path]`) for what it says about the
// figure's certainty. Source kinds are as `tax note figure` records them:
// document, cli, owner or computed; a document's ref is its data-root path.

import type { FigureTrail } from "../types";

/** A W-2 named in a data-root path: "2026/Income/W-2 Example Employer.pdf". */
const W2_DOCUMENT = /(^|[/\s_-])w-?2([\s_.-]|$)/i;

/** Whether the figure was recorded from a W-2 itself: a live ledger entry
 *  (not a stale one, which the file has since moved past) whose source is a
 *  document filed as a W-2. */
export function fromW2(trail: FigureTrail | undefined): boolean {
  return trail?.kind === "sourced" && trail.source.kind === "document" && W2_DOCUMENT.test(trail.source.ref);
}
