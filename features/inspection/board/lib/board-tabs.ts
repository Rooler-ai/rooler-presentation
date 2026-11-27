/** The Inspections page's `?tab=` strip under the summary cards. */
export type InspectionsBoardTab = "attention" | "inspections";

export const INSPECTIONS_TAB_PARAM = "tab";

export const isInspectionsBoardTab = (
  value: string | null | undefined,
): value is InspectionsBoardTab => value === "attention" || value === "inspections";

/**
 * The tab a bare `/safety/inspection` opens on: "Needs attention" while it
 * holds cards, else the table. `null` while the queue is still loading — so the
 * page doesn't open on one tab and jump to the other; `undefined` count with
 * `settled` (a failed or disabled read) falls to the table.
 */
export const defaultInspectionsTab = ({
  attentionCount,
  settled,
}: {
  attentionCount: number | undefined;
  settled: boolean;
}): InspectionsBoardTab | null => {
  if (attentionCount === undefined) return settled ? "inspections" : null;
  return attentionCount > 0 ? "attention" : "inspections";
};

/** The `?tab=` value when valid, else the default (see {@link defaultInspectionsTab}). */
export const resolveInspectionsTab = (
  tabParam: string | null | undefined,
  fallback: InspectionsBoardTab | null,
): InspectionsBoardTab | null => (isInspectionsBoardTab(tabParam) ? tabParam : fallback);
