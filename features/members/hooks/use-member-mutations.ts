"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { DEPARTMENTS_FEATURE_ROOT } from "@/entities/department";
import { dispatcherKeys } from "@/entities/dispatcher";
import { memberEntityKeys } from "@/entities/member";
import { teamEntityKeys } from "@/entities/team";
import { useMe } from "@/entities/user";
import { AUTH_ME_QUERY_KEY } from "@/shared/auth/auth-query-key";

import { membersApi } from "../api/requests";
import type {
  MemberCompaniesRead,
  MemberInvitationCreate,
  MemberInvitationRead,
  MemberUpdateResponse,
} from "../model/types";

/**
 * A role or access change moves people between departments (membership is
 * derived from roles), rosters and the dispatcher pickers (`trip:dispatch`),
 * and the members list itself. All of it is invalidated by its cross-scope
 * prefix: a change made under `?company=A` must not leave `?company=A,B`
 * showing the old role once the user switches.
 */
function useInvalidateMemberReads() {
  const queryClient = useQueryClient();
  return () => {
    for (const queryKey of [
      memberEntityKeys.root(),
      DEPARTMENTS_FEATURE_ROOT,
      teamEntityKeys.root(),
      dispatcherKeys.root(),
    ]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}

/**
 * `PATCH /core/users/{uuid} { role_uuid }`. The backend answers 400 (role not
 * found), 403 ("You cannot assign a role with permissions you do not hold" —
 * the bounded rule, also on your own row) or 502 (identity provider; nothing
 * changed) — the caller shows them with `showApiErrorToast`.
 */
export function useChangeMemberRoleMutation() {
  const invalidate = useInvalidateMemberReads();
  const queryClient = useQueryClient();
  const { user: me } = useMe();
  return useMutation<MemberUpdateResponse, unknown, { userUuid: string; roleUuid: string }>({
    mutationFn: ({ userUuid, roleUuid }) => membersApi.changeRole(userUuid, roleUuid),
    onSuccess: (_data, { userUuid }) => {
      invalidate();
      // Your own row: the auth-me context carries the role and permission set
      // every guard, `useCan` and the sidebar read — refresh it, or the old
      // access stays until the stale time.
      if (me && userUuid.toLowerCase() === me.uuid.toLowerCase()) {
        void queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
      }
    },
  });
}

/**
 * `PUT /core/members/{uuid}/companies` — replaces the member's access among the
 * caller's companies (a company left out is revoked; companies the caller
 * cannot access are untouched). 403 on your own row and on a company you
 * cannot access, 404 for a non-member.
 */
export function useSetMemberCompaniesMutation() {
  const invalidate = useInvalidateMemberReads();
  return useMutation<MemberCompaniesRead, unknown, { userUuid: string; companyUuids: string[] }>({
    mutationFn: ({ userUuid, companyUuids }) =>
      membersApi.setCompanies(userUuid, { company_uuids: companyUuids }),
    onSuccess: invalidate,
  });
}

/**
 * Invitations are listed under the members prefix, so `root()` refreshes every
 * selection's invitations list too. Nothing else changes until the invitee
 * accepts — that arrives as `member_invitation_accepted` on the org channel.
 */
function useInvalidateInvitations() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: memberEntityKeys.root() });
}

/**
 * `POST /core/members/invitations` (BAC-453). Refusals carry `detail.code`:
 * `already_member` / `already_invited` (409) and `unknown_role` (400) belong
 * to a field, `role_forbidden` / `company_forbidden` (403) and
 * `workos_failed` (502, nothing stored) are toasts — the caller maps them.
 */
export function useInviteMemberMutation() {
  const invalidate = useInvalidateInvitations();
  return useMutation<MemberInvitationRead, unknown, MemberInvitationCreate>({
    mutationFn: (data) => membersApi.invite(data),
    onSuccess: invalidate,
  });
}

/** `POST /core/members/invitations/{uuid}/resend`; `invitation_not_pending` (409) unless pending. */
export function useResendInvitationMutation() {
  const invalidate = useInvalidateInvitations();
  return useMutation<MemberInvitationRead, unknown, string>({
    mutationFn: (invitationUuid) => membersApi.resendInvitation(invitationUuid),
    onSuccess: invalidate,
  });
}

/**
 * `DELETE /core/members/invitations/{uuid}` — the link stops working and the
 * stored companies are dropped. `invitation_not_pending` (409) once accepted;
 * revoking a revoked one is a no-op 204.
 */
export function useRevokeInvitationMutation() {
  const invalidate = useInvalidateInvitations();
  return useMutation<unknown, unknown, string>({
    mutationFn: (invitationUuid) => membersApi.revokeInvitation(invitationUuid),
    onSuccess: invalidate,
  });
}
