/**
 * Thin wrappers over the generated clients for entity-level team reads.
 * Mutation endpoints stay in `features/teams` where the CRUD UI lives.
 */
import { departmentsListCompanyMemberDirectory } from "@/shared/api/generated/departments/departments";
import type { DepartmentsListCompanyMemberDirectoryParams } from "@/shared/api/generated/models/departmentsListCompanyMemberDirectoryParams";
import type { TeamsListTeamsParams } from "@/shared/api/generated/models/teamsListTeamsParams";
import { teamsGetTeam, teamsListTeams } from "@/shared/api/generated/teams/teams";

export const teamEntityApi = {
  /** Team rows (`members` null) — pickers and filter chips. */
  list: (params: TeamsListTeamsParams) => teamsListTeams(params),
  /** Detail is the only team read that carries `members`. */
  get: (uuid: string) => teamsGetTeam(uuid),
  /**
   * Flat company directory — every person annotated with their `teams[]`.
   * One drained read resolves the roster of every team at once; the
   * alternative, `GET /core/teams/{uuid}` per team, is one request per team.
   */
  memberDirectory: (params: DepartmentsListCompanyMemberDirectoryParams) =>
    departmentsListCompanyMemberDirectory(params),
};
