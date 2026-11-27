import { threadsUpdateThread } from "@/shared/api/generated/threads/threads";
import { logger } from "@/shared/lib/logger";
import { markEmailAttributeRead, useEmailThreadsStore } from "@/entities/email";

export interface EmailMarkAsReadArgs {
  grant_uuid: string;
  thread_id: string;
}

/**
 * Mark an email thread as read.
 *
 * REST replacement for the old Centrifugo RPC `email_mark_read`. Reconciles the
 * thread + attribute stores on success in case the caller didn't update them
 * optimistically.
 */
export async function markEmailThreadAsRead({
  grant_uuid,
  thread_id,
}: EmailMarkAsReadArgs): Promise<boolean> {
  try {
    await threadsUpdateThread(thread_id, { grant_uuid, thread_id, unread: false });
    useEmailThreadsStore.getState().markThreadAsReadConfirmed(thread_id);
    markEmailAttributeRead(thread_id);
    return true;
  } catch (err) {
    // Best-effort: the caller only gets `false` (the badge simply stays). HTTP
    // failures are already reported by the interceptor (no-op here); a store
    // throw becomes the only report.
    logger.captureException(err, { source: "email/mark-as-read" });
    return false;
  }
}
