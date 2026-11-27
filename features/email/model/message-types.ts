/**
 * Feature-local Email Message Types
 *
 * Normalized non-nullable shapes used by the email UI. The generated
 * `AppEmailSchemasMessagesMessageResponse` widens many fields with `| null`;
 * the `toEmailMessage` mapper in `email-messages-client` coerces them to
 * these required-field types. The send-message request keeps a typed
 * array form (vs. the generated JSON-string form) and is serialized
 * by the client wrapper before reaching the backend.
 */

import type { MessageSecurity } from "@/shared/api/generated/models";

export interface EmailParticipant {
  name: string;
  email: string;
}

export interface EmailMessageAttachment {
  id: string;
  grant_id: string;
  content_type: string;
  content_disposition: string;
  filename: string;
  size: number;
  content_id: string;
  is_inline: boolean;
  content: string;
}

export interface EmailMessage {
  id: string;
  grant_id: string;
  thread_id: string;
  subject: string;
  body: string;
  snippet: string;
  to: EmailParticipant[];
  cc: EmailParticipant[];
  bcc: EmailParticipant[];
  reply_to: EmailParticipant[];
  from: EmailParticipant[];
  attachments: EmailMessageAttachment[];
  reply_to_message_id: string;
  date: string;
  created_at: string;
  updated_at: string;
  starred: boolean;
  unread: boolean;
  folders: string[];
  labels: string[];
  is_plaintext: boolean;
  /** Mail security's verdict — `null` unless the message was flagged in enforce mode. */
  security: MessageSecurity | null;
}

export interface ListEmailMessagesResponse {
  messages: EmailMessage[];
  next_cursor: string;
  count: number;
}

export interface EmailRecipient {
  name?: string;
  email: string;
}

export interface SendEmailMessageRequest {
  grant_uuid: string;
  to: EmailRecipient[];
  subject: string;
  body: string;
  cc?: EmailRecipient[];
  bcc?: EmailRecipient[];
  reply_to?: EmailRecipient[];
  reply_to_message_id?: string;
  is_plaintext?: boolean;
  send_at?: string;
  use_draft?: boolean;
  files?: File[];
}

export interface SendEmailMessageResponse {
  message_id: string;
  thread_id: string;
  scheduled: boolean;
  schedule_id?: string;
  send_at?: string;
  message: string;
}
