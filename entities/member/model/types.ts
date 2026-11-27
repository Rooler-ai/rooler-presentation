/**
 * Type seam for organization members (`GET /core/users`, `/core/members`).
 * UI imports from here, never from `generated/` directly (adapter boundary —
 * see architecture ADRs). A member is a user of the organization: one role,
 * `companies[]` = the companies they can access among those the viewer can.
 */
import type {
  CompanySummary,
  MemberCompaniesRead,
  MemberCompaniesUpdate,
  MemberInvitationCreate,
  MemberInvitationRead,
  MemberRoleRef,
  MembersListMemberInvitationsParams,
  PageMemberInvitationRead,
  PageUserRead,
  UserRead,
  UserUpdate,
  UserUpdateResponse,
  UsersGetUsersParams,
} from "@/shared/api/generated/models";

export type MemberRead = UserRead;
export type PageMemberRead = PageUserRead;
export type MemberUpdate = UserUpdate;
export type MemberUpdateResponse = UserUpdateResponse;
export type MembersListParams = UsersGetUsersParams;
export type MemberCompanySummary = CompanySummary;

export type { MemberCompaniesRead, MemberCompaniesUpdate, MemberRoleRef };

/** `UserRead.status` — WorkOS-mirrored membership state; the API types it as a plain string. */
export const MEMBER_STATUSES = ["active", "pending", "inactive"] as const;
export type MemberStatus = (typeof MEMBER_STATUSES)[number];

export const isMemberStatus = (value: string): value is MemberStatus =>
  (MEMBER_STATUSES as readonly string[]).includes(value);

/**
 * An invitation into the organization (`/core/members/invitations`, BAC-453):
 * email + role + the companies granted when it is accepted. Kept apart from
 * the members list — an invited person is not a member until they accept.
 */
export type { MemberInvitationCreate, MemberInvitationRead, PageMemberInvitationRead };
export type MemberInvitationsListParams = MembersListMemberInvitationsParams;

/**
 * `MemberInvitationRead.status`. `expired` is computed by the backend on read
 * (a pending invitation past `expires_at`); only `pending` can be resent or revoked.
 */
export const MEMBER_INVITATION_STATUSES = ["pending", "accepted", "expired", "revoked"] as const;
export type MemberInvitationStatus = (typeof MEMBER_INVITATION_STATUSES)[number];
