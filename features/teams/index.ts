/**
 * Teams — hand-picked groups of users inside exactly one department (BAC-383).
 * Flat by design: no team-inside-team, no lead, and team membership does not
 * change department membership. Import from `@/features/teams` only.
 * Cross-feature read primitives (avatar group, members index, "dispatcher or
 * team" cell) live in `@/entities/team`; the CRUD surface is composed into the
 * department drawer by `widgets/department-teams`.
 */
export { teamsApi, teamKeys } from "./api";
export {
  useAllTeamsQuery,
  useCreateTeamMutation,
  useDeleteTeamMutation,
  useDepartmentTeamsQuery,
  useInfiniteTeamsQuery,
  useSyncTeamMembersMutation,
  useTeamDetailQuery,
  useUpdateTeamMutation,
  type TeamsQueryParams,
} from "./hooks";
export type {
  TeamCompanySummary,
  TeamCreate,
  TeamDepartmentRef,
  TeamFormValues,
  TeamMemberRead,
  TeamRead,
  TeamRef,
  TeamUpdate,
} from "./model";
export { TeamFormDialog, type TeamFormDialogProps } from "./ui";
