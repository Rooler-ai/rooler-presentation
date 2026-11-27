/**
 * Member entity — the organization's members (`GET /core/users`,
 * `GET /core/members/{uuid}/companies`), their invitations
 * (`GET /core/members/invitations`) and the cross-feature member picker.
 * Reads only: role changes and company access live in `features/members`.
 * The picker's rows are users projected with their department memberships +
 * role + online state, sourced from the departments member-directory endpoint.
 */
export { AssigneeSelect, type AssigneeSelectProps } from "./ui/assignee-select";
export {
  AssigneesPicker,
  useAssigneeNames,
  type AssigneesPickerProps,
} from "./ui/assignees-picker";
export { memberEntityApi } from "./api/requests";
export { memberEntityKeys } from "./api/query-keys";
export { useInfiniteMembersQuery, type MembersQueryParams } from "./hooks/use-members-query";
export { useMemberCompaniesQuery } from "./hooks/use-member-companies-query";
export {
  useInfiniteMemberInvitationsQuery,
  type MemberInvitationsQueryParams,
} from "./hooks/use-member-invitations-query";
export { memberLabel } from "./lib/member-label";
export {
  MEMBER_INVITATION_STATUS_PRESENTATION,
  MEMBER_ONLINE_PRESENTATION,
  MEMBER_STATUS_PRESENTATION,
  memberInvitationStatusPresentation,
  memberOnlinePresentation,
  memberStatusPresentation,
  type StatusPresentation,
} from "./lib/member-status";
export {
  MEMBER_INVITATION_STATUSES,
  MEMBER_STATUSES,
  isMemberStatus,
  type MemberCompaniesRead,
  type MemberCompaniesUpdate,
  type MemberCompanySummary,
  type MemberInvitationCreate,
  type MemberInvitationRead,
  type MemberInvitationStatus,
  type MemberInvitationsListParams,
  type MemberRead,
  type MemberRoleRef,
  type MemberStatus,
  type MemberUpdate,
  type MemberUpdateResponse,
  type MembersListParams,
  type PageMemberInvitationRead,
  type PageMemberRead,
} from "./model/types";
