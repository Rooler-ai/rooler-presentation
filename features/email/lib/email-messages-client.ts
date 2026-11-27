import {
  messagesListMessages,
  messagesSendMessage,
} from "@/shared/api/generated/messages/messages";
import type {
  AppEmailSchemasMessagesMessageResponse,
  EmailContact,
  MessageAttachment,
  MessagesListMessagesParams,
} from "@/shared/api/generated/models";
import type {
  EmailMessage,
  EmailMessageAttachment,
  EmailParticipant,
  EmailRecipient,
  ListEmailMessagesResponse,
  SendEmailMessageRequest,
  SendEmailMessageResponse,
} from "@/features/email/model/message-types";

function toParticipant(c: EmailContact): EmailParticipant {
  return { name: c.name ?? "", email: c.email };
}

function toAttachment(a: MessageAttachment): EmailMessageAttachment {
  return {
    id: a.id,
    grant_id: a.grant_id ?? "",
    content_type: a.content_type ?? "",
    content_disposition: a.content_disposition ?? "",
    filename: a.filename ?? "",
    size: a.size ?? 0,
    content_id: a.content_id ?? "",
    is_inline: a.is_inline ?? false,
    content: a.content ?? "",
  };
}

function toEmailMessage(m: AppEmailSchemasMessagesMessageResponse): EmailMessage {
  return {
    id: m.id,
    grant_id: m.grant_id,
    thread_id: m.thread_id ?? "",
    subject: m.subject,
    body: m.body,
    snippet: m.snippet ?? "",
    to: m.to.map(toParticipant),
    cc: (m.cc ?? []).map(toParticipant),
    bcc: (m.bcc ?? []).map(toParticipant),
    reply_to: (m.reply_to ?? []).map(toParticipant),
    from: (m.from ?? []).map(toParticipant),
    attachments: (m.attachments ?? []).map(toAttachment),
    // Dropped from MessageResponse (they were always-default placeholders;
    // Gmail labels live in `folders`) — keep the local shape on static
    // fallbacks.
    reply_to_message_id: "",
    date: m.date ?? "",
    created_at: m.created_at ?? "",
    updated_at: m.created_at ?? "",
    starred: m.starred ?? false,
    unread: m.unread ?? false,
    folders: m.folders ?? [],
    labels: [],
    is_plaintext: false,
    security: m.security ?? null,
  };
}

function buildListParams(opts: {
  grant_uuid: string;
  page?: number;
  limit?: number;
  filter?: Record<string, unknown>;
}): MessagesListMessagesParams {
  const params: Record<string, unknown> = { grant_uuid: opts.grant_uuid };
  if (opts.page !== undefined) params.page = opts.page;
  if (opts.limit !== undefined) params.limit = opts.limit;
  if (opts.filter) {
    for (const [k, v] of Object.entries(opts.filter)) {
      if (v !== undefined && v !== null && v !== "") {
        params[`filter[${k}]`] = v;
      }
    }
  }
  return params as MessagesListMessagesParams;
}

function recipientsJson(list?: EmailRecipient[]): string | undefined {
  if (!list || list.length === 0) return undefined;
  return JSON.stringify(list);
}

export const emailMessagesClient = {
  listMessages: async (opts: {
    grant_uuid: string;
    page?: number;
    limit?: number;
    filter?: Record<string, unknown>;
  }): Promise<ListEmailMessagesResponse> => {
    const response = await messagesListMessages(buildListParams(opts));
    return {
      messages: response.messages.map(toEmailMessage),
      next_cursor: response.next_cursor ?? "",
      count: response.count,
    };
  },

  sendMessage: async (data: SendEmailMessageRequest): Promise<SendEmailMessageResponse> => {
    return messagesSendMessage({
      grant_uuid: data.grant_uuid,
      to: JSON.stringify(data.to),
      subject: data.subject,
      body: data.body,
      cc: recipientsJson(data.cc),
      bcc: recipientsJson(data.bcc),
      reply_to: recipientsJson(data.reply_to),
      reply_to_message_id: data.reply_to_message_id,
      is_plaintext: data.is_plaintext,
      send_at: data.send_at,
      use_draft: data.use_draft,
      files: data.files as Blob[] | undefined,
    }) as Promise<SendEmailMessageResponse>;
  },
};
