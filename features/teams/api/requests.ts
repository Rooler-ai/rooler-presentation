/**
 * Thin wrappers over the generated `teams` client — one adapter file to fix if
 * the backend relocates the tag on a regen.
 */
import {
  teamsAddTeamMembers,
  teamsCreateTeam,
  teamsDeleteTeam,
  teamsGetTeam,
  teamsListTeams,
  teamsRemoveTeamMember,
  teamsTeamsQueryConfig,
  teamsUpdateTeam,
} from "@/shared/api/generated/teams/teams";

import type { TeamCreate, TeamMembersAdd, TeamUpdate, TeamsListTeamsParams } from "../model/types";

export const teamsApi = {
  list: (params: TeamsListTeamsParams) => teamsListTeams(params),
  /** Detail is the only shape carrying `members` — list rows leave it null. */
  get: (uuid: string) => teamsGetTeam(uuid),
  create: (data: TeamCreate) => teamsCreateTeam(data),
  update: (uuid: string, data: TeamUpdate) => teamsUpdateTeam(uuid, data),
  /** Soft delete → 204; the team then reads as `null` wherever it was referenced. */
  remove: (uuid: string) => teamsDeleteTeam(uuid),
  /** Idempotent — re-adding an existing member is not an error. */
  addMembers: (uuid: string, data: TeamMembersAdd) => teamsAddTeamMembers(uuid, data),
  removeMember: (uuid: string, userUuid: string) => teamsRemoveTeamMember(uuid, userUuid),
  /** Filter/sort/search schema for the list — drives the Query Filter UI. */
  queryConfig: () => teamsTeamsQueryConfig(),
};
