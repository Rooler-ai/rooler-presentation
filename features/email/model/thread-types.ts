/**
 * Feature-local Email Thread Types
 *
 * Normalized non-nullable shapes used by the email UI. The generated
 * `ThreadResponse` widens many fields with `| null`; the `toEmailThread`
 * mapper in `email-threads-client` coerces them to these required-field types.
 */

export interface ThreadParticipant {
  name: string;
  email: string;
}

export interface EmailThread {
  id: string;
  grant_id: string;
  subject: string;
  participants: ThreadParticipant[];
  snippet: string;
  folders: string[];
  starred: boolean;
  unread: boolean;
  has_attachments: boolean;
  message_count: number;
  earliest_message_date: string;
  latest_message_received_date: string;
  latest_message_sent_date: string;
  created_at: string;
  updated_at: string;
}

/**
 * Allowed filter fields for email threads.
 * Expanded server-side from `filter[<key>]=<value>` query params.
 */
export type ThreadFilterField =
  | "any_email"
  | "from"
  | "to"
  | "cc"
  | "bcc"
  | "subject"
  | "has_attachment"
  | "unread"
  | "earliest_message_date"
  | "latest_message_after"
  | "latest_message_before"
  | "search_query_native"
  | "in"
  | "page_token";

export type ThreadFilters = {
  [key in ThreadFilterField]?: string | boolean | number;
};
