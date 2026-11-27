"use client";

import { type IssueRead } from "../../model/types";

export interface IssueDescriptionSectionProps {
  issue: IssueRead;
}

/**
 * "Description" card (Figma 3267:72316) — the second card of the main column,
 * its own `bg-surface` block separated from Location and Task lines by the
 * column's 4px gutters.
 *
 * Nothing here patches. The name lives in the page header and the note is
 * edited through the page's single Edit draft ({@link IssueEditTaskSection}),
 * which swaps into this exact section frame so pressing Edit does not shift the
 * map down the page.
 */
export function IssueDescriptionSection({ issue }: IssueDescriptionSectionProps) {
  return (
    <section className="flex flex-col gap-2 bg-surface p-4">
      <h2 className="text-lg/6 font-semibold text-label">Description</h2>
      {issue.note?.trim() ? (
        <p className="text-sm/5 whitespace-pre-wrap text-label">{issue.note}</p>
      ) : (
        <p className="text-sm/5 text-label-secondary">No description.</p>
      )}
    </section>
  );
}
