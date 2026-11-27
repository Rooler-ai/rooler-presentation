/**
 * Thin wrappers over the generated `users` / `members` clients for the READ
 * side of organization members — one adapter file to fix if the backend
 * relocates a tag on a regen. Writes (role change, company access) live in
 * `features/members`. `DELETE /core/users/{uuid}` is deliberately not wrapped:
 * it only revokes the SELECTED companies — access goes through
 * `PUT /core/members/{uuid}/companies`.
 */
import {
  membersGetMemberCompanies,
  membersListMemberInvitations,
  membersMemberInvitationsQueryConfig,
} from "@/shared/api/generated/members/members";
import {
  usersGetUser,
  usersGetUsers,
  usersUsersQueryConfig,
} from "@/shared/api/generated/users/users";

import type { MemberInvitationsListParams, MembersListParams } from "../model/types";

export const memberEntityApi = {
  /**
   * `GET /core/users` — querykit page of the organization's ACTIVE members
   * (whatever `?company=` says; the selection never filters them). `search`
   * matches first / last name only; `status` / `role_obj.uuid` are filters.
   */
  list: (params: MembersListParams) => usersGetUsers(params),
  /** `GET /core/users/query-config` — the filter / sort / search allowlist. */
  queryConfig: () => usersUsersQueryConfig(),
  /** `GET /core/users/{uuid}` — 404 only for a non-member. */
  get: (userUuid: string) => usersGetUser(userUuid),
  /** `GET /core/members/{uuid}/companies` — the member's access among the viewer's companies. */
  companies: (userUuid: string) => membersGetMemberCompanies(userUuid),
  /**
   * `GET /core/members/invitations` — querykit page of EVERY invitation of the
   * organization (never narrowed by `?company=`); `status` is a filter,
   * `search` matches the email. Needs `member:create`.
   */
  invitations: (params: MemberInvitationsListParams) => membersListMemberInvitations(params),
  /** `GET /core/members/invitations/query-config` — filter / sort / search allowlist. */
  invitationsQueryConfig: () => membersMemberInvitationsQueryConfig(),
};
