import {
  membersCreateMemberInvitation,
  membersPutMemberCompanies,
  membersResendMemberInvitation,
  membersRevokeMemberInvitation,
} from "@/shared/api/generated/members/members";
import { usersUpdateUser } from "@/shared/api/generated/users/users";

import type { MemberCompaniesUpdate, MemberInvitationCreate } from "../model/types";

export const membersApi = {
  changeRole: (userUuid: string, roleUuid: string) =>
    usersUpdateUser(userUuid, { role_uuid: roleUuid }),
  setCompanies: (userUuid: string, data: MemberCompaniesUpdate) =>
    membersPutMemberCompanies(userUuid, data),
  /** `POST /core/members/invitations` → 201 with the invitation (BAC-453). */
  invite: (data: MemberInvitationCreate) => membersCreateMemberInvitation(data),
  /** `POST /core/members/invitations/{uuid}/resend` — a new email, same role and companies. */
  resendInvitation: (invitationUuid: string) => membersResendMemberInvitation(invitationUuid),
  /** `DELETE /core/members/invitations/{uuid}` — revoked in WorkOS, companies dropped; 204. */
  revokeInvitation: (invitationUuid: string) => membersRevokeMemberInvitation(invitationUuid),
};
