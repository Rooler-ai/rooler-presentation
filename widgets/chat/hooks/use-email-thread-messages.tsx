import { useCallback, useEffect, useState } from "react";
import { useEmailGrants, useEmailThreadsStore } from "@/entities/email";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { breadcrumb, logger } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";
import { realtimeEventBus } from "@/shared/realtime/event-bus";
import type { MessageSecurity } from "@/shared/api/generated/models";
import { verdictEventToSecurity } from "@/features/email";
import type { GenericMessage } from "../model/generic-message";

/** Minimal shape of rows returned by `emailMessagesClient.listMessages`. */
type EmailListMessageRow = {
  id: string;
  date?: string;
  snippet?: string;
  body?: string;
  subject?: string;
  from?: Array<{ name?: string; email?: string }>;
  to?: Array<{ name?: string; email?: string }>;
  cc?: Array<{ name?: string; email?: string }>;
  bcc?: Array<{ name?: string; email?: string }>;
  reply_to?: Array<{ email?: string }>;
  in_reply_to?: string;
  security?: MessageSecurity | null;
  attachments?: Array<{
    id: string;
    is_inline?: boolean;
    filename?: string;
    size?: number;
    content_type?: string;
    content_id?: string;
  }>;
};

type Grant = { uuid: string; authenticated_email?: string | null };

/** Maps raw email rows into the UI's GenericMessage shape, oldest-first. */
function transformEmailMessages(
  rows: EmailListMessageRow[],
  grantUuid: string,
  grants: Grant[],
): GenericMessage[] {
  const authenticatedEmail = grants.find((g) => g.uuid === grantUuid)?.authenticated_email;

  const transformed: GenericMessage[] = rows.map((msg) => {
    const from = msg.from?.[0];
    const to = msg.to || [];
    const cc = msg.cc || [];
    const bcc = msg.bcc || [];

    // Safe date parsing — msg.date is an ISO 8601 string like "2025-11-22T14:13:52Z"
    let messageDate: string;
    try {
      messageDate = msg.date ? new Date(msg.date).toISOString() : new Date().toISOString();
    } catch {
      // An unparsable date is display-only — fall back to "now" and leave a trail.
      breadcrumb(
        "chat.email",
        "invalid message date — using now",
        { messageId: msg.id },
        "warning",
      );
      messageDate = new Date().toISOString();
    }

    // Filter out inline attachments (those embedded in the HTML body)
    const actualAttachments = msg.attachments?.filter((att) => !att.is_inline) || [];

    return {
      id: msg.id,
      text: msg.snippet || "",
      htmlBody: msg.body || "",
      subject: msg.subject || "(no subject)",
      isOutgoing: from?.email === authenticatedEmail,
      date: messageDate,
      senderName: from?.name || from?.email || "Unknown",
      from: from?.name || from?.email,
      fromEmail: from?.email,
      to: to.map((t) => ({ name: t.name, email: t.email ?? "" })),
      cc: cc.map((c) => ({ name: c.name, email: c.email ?? "" })),
      bcc: bcc.map((b) => ({ name: b.name, email: b.email ?? "" })),
      replyToEmail: msg.reply_to?.[0]?.email,
      replyToMessageId: msg.in_reply_to,
      security: msg.security ?? null,
      attachments: actualAttachments.map((att) => ({
        id: att.id,
        name: att.filename || "attachment",
        size: att.size ? `${(att.size / 1024).toFixed(1)} KB` : "Unknown",
        type: att.content_type?.startsWith("image/")
          ? "image"
          : att.content_type?.startsWith("video/")
            ? "video"
            : "document",
        url: att.content_id ? `cid:${att.content_id}` : undefined,
      })),
    };
  });

  // Oldest first for chronological order
  transformed.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  return transformed;
}

/**
 * Loads and caches the messages of an email thread, transformed to GenericMessage.
 * Reloads automatically when the thread/grant changes; `reloadEmailMessages` lets
 * callers (e.g. the composer after sending) refresh without duplicating the transform.
 *
 * It also reloads when the thread's row in the threads store gets a newer
 * message date. That row is what every source of "something arrived" writes
 * to — `message_created` on the notifications channel (`handleMessageCreated`
 * stamps it), the sidebar's list refresh (server dates), a send — so an open
 * thread picks up a reply without knowing which of them noticed it. Until the
 * backend publishes `message_created` (it does not today — see
 * docs/guides/realtime.md), the list refresh is the one that fires.
 */
export function useEmailThreadMessages({
  threadId,
  grantUuid,
}: {
  threadId?: string | null;
  grantUuid?: string | null;
}) {
  const grants = useEmailGrants();
  // `/email/messages` needs `email:read`; without it the thread is never asked for.
  const canReadEmail = useCan(PERMISSIONS.EMAIL_READ);
  const [emailMessages, setEmailMessages] = useState<GenericMessage[]>([]);
  const [isLoadingEmailMessages, setIsLoadingEmailMessages] = useState(false);
  /* A primitive, so the subscription only re-renders when the thread's own
     dates move — not on every unrelated store write. */
  const threadStamp = useEmailThreadsStore((state) => {
    const thread = threadId ? state.threads.get(threadId) : undefined;
    return thread
      ? `${thread.latest_message_received_date}|${thread.latest_message_sent_date}`
      : null;
  });

  const reloadEmailMessages = useCallback(async () => {
    if (!threadId || !grantUuid || !canReadEmail) return;

    setIsLoadingEmailMessages(true);
    try {
      const { emailMessagesClient } = await import("@/features/email/lib/email-messages-client");
      const response = await emailMessagesClient.listMessages({
        grant_uuid: grantUuid,
        filter: { thread_id: threadId },
      });

      if (response.messages) {
        setEmailMessages(transformEmailMessages(response.messages, grantUuid, grants));
      } else {
        setEmailMessages([]);
      }
    } catch (err) {
      // No-op for an HTTP failure (interceptor); the only report for the lazy
      // import or the transform throwing.
      logger.captureException(err, { source: "chat/email-thread-messages", threadId });
      showApiErrorToast(err, "Could not load the email messages.");
    } finally {
      setIsLoadingEmailMessages(false);
    }
  }, [threadId, grantUuid, grants, canReadEmail]);

  // Load when the thread / grant / grants change — and again whenever the
  // thread's dates move in the store (a new message landed, by any route).
  // Opening a thread changes every dependency in one render, so that is one
  // load, not two.
  useEffect(() => {
    if (!threadId || !grantUuid) return;
    reloadEmailMessages();
  }, [threadId, grantUuid, reloadEmailMessages, threadStamp]);

  /** Replace one message's `security` (a release / block from its banner). */
  const setMessageSecurity = useCallback((messageId: string, security: MessageSecurity | null) => {
    setEmailMessages((current) => {
      const index = current.findIndex((message) => String(message.id) === messageId);
      if (index === -1) return current;
      const next = current.slice();
      next[index] = { ...next[index]!, security };
      return next;
    });
  }, []);

  /* Mail security scans a message a few seconds after it lands. The messages
     live in this hook's state, not the email feature's thread cache that
     `useEmailRealtime` patches — so follow `mail_security_verdict` here too. */
  useEffect(() => {
    if (!grantUuid) return;
    return realtimeEventBus.onNotification("mail_security_verdict", (_qc, _scopeKey, payload) => {
      const event = verdictEventToSecurity(payload);
      if (!event || event.grantUuid !== grantUuid) return;
      setMessageSecurity(event.messageId, event.security);
    });
  }, [grantUuid, setMessageSecurity]);

  return { emailMessages, isLoadingEmailMessages, reloadEmailMessages, setMessageSecurity };
}
