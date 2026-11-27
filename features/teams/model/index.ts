/**
 * Type seam for Teams. UI imports from here, never from `generated/` directly
 * (adapter boundary — see architecture ADRs).
 */
export type {
  PageTeamRead,
  TeamCompanySummary,
  TeamCreate,
  TeamDepartmentRef,
  TeamMemberRead,
  TeamMembersAdd,
  TeamRead,
  TeamRef,
  TeamUpdate,
  TeamsListTeamsParams,
} from "./types";
export {
  defaultTeamCompanyUuids,
  diffTeamMembers,
  teamCreateFormSchema,
  teamEditFormSchema,
  teamFormSchema,
  teamFormValuesToCreate,
  teamFormValuesToUpdate,
  teamRosterWithLead,
  teamToFormValues,
  type TeamFormValues,
} from "./team-form-schema";
