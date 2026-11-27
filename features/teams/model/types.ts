/**
 * Type seam for Teams. UI imports from here, never from `generated/` directly
 * (adapter boundary — see architecture ADRs).
 */
import type {
  AppCoreSchemasDepartmentDepartmentRef as TeamDepartmentRef,
  CompanySummary as TeamCompanySummary,
  PageTeamRead,
  TeamCreate,
  TeamMemberRead,
  TeamMembersAdd,
  TeamRead,
  TeamRef,
  TeamUpdate,
  TeamsListTeamsParams,
} from "@/shared/api/generated/models";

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
};
