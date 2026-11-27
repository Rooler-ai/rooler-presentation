"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { useReportMessageMutation } from "@/entities/mail-security";
import type { MailSecurityVerdictDetail, MessageSecurity } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { showSuccessToast } from "@/shared/ui/toast-helpers";

import { applyMessageSecurityToCache } from "../lib/message-security-cache";
import { reportPhishingToastMessage, securityFromVerdict } from "../lib/message-security";

/**
 * After a release / block-sender on an opened message: write the verdict back
 * onto the message's `security` in this feature's thread cache (the
 * mail-security entity refreshes its own caches, it cannot reach this one).
 */
export function usePatchMessageSecurity(grantUuid: string | undefined, messageId: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useCallback(
    (verdict: MailSecurityVerdictDetail, previous: MessageSecurity | null | undefined) => {
      if (!grantUuid) return;
      applyMessageSecurityToCache(
        queryClient,
        scopeKey,
        grantUuid,
        messageId,
        securityFromVerdict(verdict, previous),
      );
    },
    [queryClient, scopeKey, grantUuid, messageId],
  );
}

/**
 * "Report as phishing" for one mailbox (`grantUuid` = the connection uuid).
 * Mounted on the message row, not the menu item: the context menu unmounts
 * its items on close, which would drop a per-call `onSuccess`. `canReport`
 * needs `personal_integration:update`. Failures are
 * toasted by the entity hook.
 */
export function useReportPhishing(grantUuid: string | undefined) {
  const canUpdate = useCan(PERMISSIONS.PERSONAL_INTEGRATION_UPDATE);
  const mutation = useReportMessageMutation();
  const { mutate } = mutation;

  const report = useCallback(
    (messageId: string) => {
      if (!grantUuid) return;
      mutate(
        { connection_uuid: grantUuid, message_id: messageId },
        { onSuccess: (result) => showSuccessToast(reportPhishingToastMessage(result.status)) },
      );
    },
    [grantUuid, mutate],
  );

  return {
    canReport: canUpdate && Boolean(grantUuid),
    report,
    isPending: mutation.isPending,
  };
}
