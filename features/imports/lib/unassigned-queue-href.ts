import type { ImportKind } from "@/shared/api/generated/models";

/**
 * Where an import's unassigned rows wait to be filed: the transactions table
 * of their kind, opened on its Unassigned view. App-relative — render it
 * through `ScopedLink`, which adds the organization and keeps `?company=`.
 * `null` for kinds that never leave rows unassigned.
 */
export const unassignedQueueHref = (kind: ImportKind | null | undefined): string | null => {
  if (kind === "fuel") return "/fuel/transactions?view=unassigned";
  if (kind === "toll") return "/tolls?view=unassigned";
  return null;
};

/** "3 unassigned" in the async task's one-line summary; nothing when none. */
export const unassignedSummary = (unassigned: number | null | undefined): string | null =>
  unassigned ? `${unassigned} unassigned — file them in the Unassigned queue` : null;
