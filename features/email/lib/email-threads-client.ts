import {
  threadsDeleteThread,
  threadsGetThread,
  threadsListThreads,
  threadsUpdateThread,
} from "@/shared/api/generated/threads/threads";
import type {
  ThreadResponse,
  UpdateThreadRequest,
} from "@/shared/api/generated/models";
import type { EmailThread } from "@/features/email/model/thread-types";
import { buildThreadsListParams } from "./thread-params";

/** Coerce generated nullable fields to the legacy required-field EmailThread shape. */
function toEmailThread(t: ThreadResponse): EmailThread {
  return {
    id: t.id,
    grant_id: t.grant_id,
    subject: t.subject,
    participants: t.participants.map((p) => ({
      name: p.name ?? "",
      email: p.email,
    })),
    snippet: t.snippet ?? "",
    folders: t.folders ?? [],
    starred: t.starred ?? false,
    unread: t.unread ?? false,
    has_attachments: t.has_attachments ?? false,
    message_count: t.message_count ?? 0,
    earliest_message_date: t.earliest_message_date ?? "",
    latest_message_received_date: t.latest_message_received_date ?? "",
    latest_message_sent_date: t.latest_message_sent_date ?? "",
    created_at: t.created_at ?? "",
    updated_at: t.updated_at ?? "",
  };
}

export const emailThreadsClient = {
  listThreads: async (opts: {
    grant_uuid: string;
    page?: number;
    limit?: number;
    filter?: Record<string, unknown>;
  }) => {
    const response = await threadsListThreads(buildThreadsListParams(opts));
    return {
      threads: response.threads.map(toEmailThread),
      next_cursor: response.next_cursor ?? null,
      count: response.count,
    };
  },

  getThread: (threadId: string, opts: { grant_uuid: string }) =>
    threadsGetThread(threadId, { grant_uuid: opts.grant_uuid }),

  updateThread: (threadId: string, data: UpdateThreadRequest) =>
    threadsUpdateThread(threadId, data),

  deleteThread: (threadId: string, opts: { grant_uuid: string }) =>
    threadsDeleteThread(threadId, { grant_uuid: opts.grant_uuid }),
};
