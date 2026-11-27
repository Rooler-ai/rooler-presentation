/**
 * Team entity (BAC-383) — public API for read primitives shared across
 * features: the members index, the avatar-group display and the
 * "dispatcher or team" cell. The CRUD UI lives in `features/teams`.
 * Import from `@/entities/team` only; deep imports forbidden.
 */
export { teamEntityApi, teamEntityKeys } from "./api";
export { useTeamMembers, useTeamMembersIndex, useTeamOptionsQuery, type TeamOption } from "./hooks";
export {
  indexMembersByTeam,
  teamCoversAnyCompany,
  teamMemberName,
  type TeamCompaniesSource,
  type TeamMemberSource,
} from "./lib";
export type { CompanyMemberRead, TeamMember, TeamMemberRead, TeamRef, TeamSummary } from "./model";
export {
  ManagerCell,
  TeamAvatarGroup,
  type ManagerCellProps,
  type TeamAvatarGroupProps,
} from "./ui";
