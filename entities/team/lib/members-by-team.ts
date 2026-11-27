import type { TeamMember } from "../model/types";

/** The slice of a directory row this index reads — keeps the helper testable without a full DTO. */
export interface TeamMemberSource {
  uuid: string;
  full_name?: string | null;
  teams?: readonly { uuid: string }[] | null;
}

/** A person with no name on their record still needs a readable avatar. */
export const teamMemberName = (member: Pick<TeamMemberSource, "full_name">): string =>
  member.full_name?.trim() || "Unnamed user";

/**
 * Team uuid → its members, from the company member directory (each row lists
 * the person's `teams[]`). Rosters are sorted by name so an avatar group and
 * its tooltip read the same order on every render. A team no row mentions is
 * simply absent — callers treat a missing key as "no resolved members".
 */
export function indexMembersByTeam(
  members: readonly TeamMemberSource[],
): ReadonlyMap<string, readonly TeamMember[]> {
  const index = new Map<string, TeamMember[]>();

  for (const member of members) {
    for (const team of member.teams ?? []) {
      const entry: TeamMember = { uuid: member.uuid, fullName: teamMemberName(member) };
      const roster = index.get(team.uuid);
      if (roster) roster.push(entry);
      else index.set(team.uuid, [entry]);
    }
  }

  for (const roster of index.values()) {
    roster.sort((a, b) => a.fullName.localeCompare(b.fullName));
  }

  return index;
}
