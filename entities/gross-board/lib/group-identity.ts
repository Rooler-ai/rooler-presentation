import type { GrossBoardDispatcherGroup } from "../model/types";

type GroupOwner = Pick<GrossBoardDispatcherGroup, "dispatch" | "dispatcher">;

/**
 * Stable identity of a board group. The backend groups by `dispatch` — a
 * dispatcher OR a team (BAC-384) — so that uuid wins; `dispatcher` is the
 * pre-team shape and cannot tell two teams apart.
 */
export const grossBoardGroupKey = (group: GroupOwner): string =>
  group.dispatch?.uuid || group.dispatcher?.uuid || "unassigned";

/** True when a team, not a person, owns the group. */
export const isTeamGroup = (group: GroupOwner): boolean => group.dispatch?.kind === "team";

/**
 * The group's display name. A team is marked "(team)" — the same wording the
 * live board's sheet mode uses — so "D1" the team never reads as a person.
 */
export const grossBoardGroupLabel = (group: GroupOwner): string => {
  const label = group.dispatch?.label?.trim() || group.dispatcher?.full_name?.trim();
  if (!label) return "Unassigned";
  return isTeamGroup(group) ? `${label} (team)` : label;
};
