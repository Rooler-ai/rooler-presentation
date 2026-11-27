"use client";

import { useEffect } from "react";

import { memberEntityKeys } from "@/entities/member";
import { DEPARTMENTS_FEATURE_ROOT } from "@/entities/department";
import { realtimeEventBus } from "@/shared/realtime/event-bus";

/**
 * `member_invitation_accepted` on the org channel (`live-board:org-{id}`,
 * BAC-453): the invitation turns "Accepted" and a new member appears with the
 * invited role and companies — refresh every members / invitations list (the
 * cross-scope `root()`) and the department rosters, which follow roles.
 */
export function useMemberInvitationsRealtime() {
  useEffect(
    () =>
      realtimeEventBus.onOrgEvent("member_invitation_accepted", (qc) => {
        void qc.invalidateQueries({ queryKey: memberEntityKeys.root() });
        void qc.invalidateQueries({ queryKey: DEPARTMENTS_FEATURE_ROOT });
      }),
    [],
  );
}
