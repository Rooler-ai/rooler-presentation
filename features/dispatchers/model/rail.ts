import type { DispatcherTeamRef } from "@/shared/api/generated/models";

/** "Part of team": every team the dispatcher is on, by name; null when none. */
export const teamsLine = (
  teams: readonly DispatcherTeamRef[] | null | undefined,
): string | null => {
  const names = (teams ?? []).map((team) => team.name.trim()).filter(Boolean);
  return names.length ? names.join(", ") : null;
};
