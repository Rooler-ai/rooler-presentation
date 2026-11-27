"use client";

import {
  useEmailThreadsStore,
  selectUnreadCount,
} from "@/entities/email/model/stores/email-threads.store";

/**
 * Reactive total unread-thread count across all cached email grants.
 * Drives the chat-button badge in the tenant shell.
 */
export function useEmailThreadsUnreadCount(): number {
  return useEmailThreadsStore(selectUnreadCount);
}
