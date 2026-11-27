"use client";

import { useEffect } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { realtimeEventBus } from "@/shared/realtime/event-bus";
import type { ScopeKey } from "@/shared/tenancy";
import {
  addEmailAttribute,
  handleNewEmailMessage,
  readEmailAttributes,
  applyEmailGrantUpdated,
  applyEmailGrantDeleted,
  applyEmailGrantExpired,
  useEmailThreadsStore,
} from "@/entities/email";
import type {
  EmailGrantDeletedData,
  EmailGrantExpiredData,
  EmailGrantUpdatedData,
  EmailMessageCreatedNotification,
} from "@/shared/realtime/types";

import { emailKeys } from "../api/query-keys";
import { applyMessageSecurityToCache } from "../lib/message-security-cache";
import { verdictEventToSecurity } from "../lib/message-security";

/**
 * A mailbox is an integrations connection too — its card and detail page
 * show the same state. `integrationsKeys` lives in features/integrations,
 * which this feature cannot import, so its root is repeated here.
 */
const invalidateMailboxConnections = (queryClient: QueryClient): Promise<void> =>
  queryClient.invalidateQueries({ queryKey: ["integrations"] });

/**
 * Binds the email notifications to the two places a thread list lives: the
 * threads store (the chat sidebar reads it, and the open thread reloads off
 * its row's dates) and the TanStack lists (`useEmailThreadsListQuery`, the
 * live board's email shell), which the store never reaches. The backend does
 * not publish `message_created` today (verified 2026-09-07 — see
 * docs/guides/realtime.md); the sidebar refreshes its list on a timer until
 * it does, and this handler is what takes over the moment it does.
 */
/*
 * `canReadEmail` (`email:read`) gates the mailbox events — new messages and
 * propagated attributes feed caches that only an `email:read` user ever
 * fills. The grant events stay bound for everyone: a mailbox is an
 * integrations connection, and connecting / disconnecting one is not gated.
 */
export function useEmailRealtime(isAuthenticated: boolean, canReadEmail: boolean) {
  useEffect(() => {
    if (!isAuthenticated) return;

    const handleMessageCreated = (
      queryClient: QueryClient,
      scopeKey: ScopeKey,
      payload: EmailMessageCreatedNotification,
    ): Promise<void> => {
      const data = payload.data;
      if (!data?.thread_id) return Promise.resolve();

      const store = useEmailThreadsStore.getState();
      const grantUuid = payload.grant_uuid ?? store.getThread(data.thread_id)?.grant_uuid;
      /* A thread the store has never seen needs a grant to be filed under —
         without one the row would land grantless and never show in any list.
         The refetch below brings it in with everything else filled in. */
      if (grantUuid) {
        store.handleMessageCreated(data.thread_id, grantUuid, {
          unread: Boolean(data.unread),
          has_attachments: Boolean(data.has_attachments),
          subject: data.subject ?? "",
          snippet: data.snippet ?? "",
        });
      }
      if (data.unread) {
        handleNewEmailMessage(data.thread_id);
      }

      // Returned, not voided: the bus reports a rejection itself (§2.6). The
      // bus's scope key is the one the page's lists are keyed on.
      return queryClient.invalidateQueries({
        queryKey: grantUuid
          ? emailKeys.threadListsByGrant(scopeKey, grantUuid)
          : emailKeys.all(scopeKey),
      });
    };

    const unbindMailbox = canReadEmail
      ? [
          realtimeEventBus.onNotification("message_created", (qc, scopeKey, payload) =>
            handleMessageCreated(qc, scopeKey, payload),
          ),
          realtimeEventBus.onNotification("message_created_truncated", (qc, scopeKey, payload) =>
            handleMessageCreated(qc, scopeKey, payload),
          ),
          /* Mail security scanned a message (enforce mode, non-clean) a few
             seconds after `message_created`: write its `security` onto the
             cached message so the open thread shows the banner. A message no
             page holds yet needs nothing — the thread's next read carries it. */
          realtimeEventBus.onNotification("mail_security_verdict", (qc, scopeKey, payload) => {
            const event = verdictEventToSecurity(payload);
            if (!event) return;
            applyMessageSecurityToCache(
              qc,
              scopeKey,
              event.grantUuid,
              event.messageId,
              event.security,
            );
          }),
          realtimeEventBus.onNotification("email_attribute_propagated", (_qc, _cid, payload) => {
            const data = payload.data;
            if (!data?.uuid) return;

            const existing = readEmailAttributes().attributes.find((a) => a.uuid === data.uuid);
            if (existing) return;

            addEmailAttribute({
              uuid: data.uuid,
              nylas_thread_id: data.nylas_thread_id ?? "",
              subject: data.subject ?? "",
              custom_subject: data.custom_subject ?? "",
              display_subject: data.custom_subject ?? data.subject ?? "",
              snippet: data.snippet ?? "",
              workflow_status: data.workflow_status ?? "",
              created_at: data.created_at ?? "",
              updated_at: data.updated_at ?? "",
              grant: data.grant,
              load: data.load,
              is_unread: false,
              unread_count: 0,
            } as Parameters<typeof addEmailAttribute>[0]);
          }),
        ]
      : [];

    const unbind = [
      ...unbindMailbox,
      realtimeEventBus.onNotification("grant_updated", (qc, _cid, payload) => {
        applyEmailGrantUpdated(payload.data as EmailGrantUpdatedData);
        return invalidateMailboxConnections(qc);
      }),
      realtimeEventBus.onNotification("grant_deleted", (qc, _cid, payload) => {
        applyEmailGrantDeleted(payload.data as EmailGrantDeletedData);
        return invalidateMailboxConnections(qc);
      }),
      realtimeEventBus.onNotification("grant_expired", (qc, _cid, payload) => {
        applyEmailGrantExpired(payload.data as EmailGrantExpiredData);
        return invalidateMailboxConnections(qc);
      }),
    ];

    return () => unbind.forEach((fn) => fn());
  }, [isAuthenticated, canReadEmail]);
}
