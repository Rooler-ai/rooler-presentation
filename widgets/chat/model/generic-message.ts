import type { MessageSecurity } from "@/shared/api/generated/models";

/**
 * Generic message interface — can represent Telegram, Email, or any chat message.
 * Used by MessagingView and its child components (media display, message rows).
 */
export interface GenericMessage {
  id: string | number;
  text?: string | null;
  isOutgoing: boolean;
  date: string | Date;

  // Sender info
  senderName?: string;
  senderFirstName?: string;
  senderLastName?: string;
  senderUsername?: string;

  // Email-specific fields
  subject?: string;
  htmlBody?: string; // HTML content for emails
  from?: string;
  fromEmail?: string;
  to?: Array<{ name?: string; email: string }>;
  cc?: Array<{ name?: string; email: string }>;
  bcc?: Array<{ name?: string; email: string }>;
  replyToEmail?: string;
  replyToMessageId?: string;
  /** Mail security's verdict on an email — `null` / absent unless it was flagged. */
  security?: MessageSecurity | null;

  // Media
  hasMedia?: boolean;
  mediaType?: string;
  attachments?: Array<{
    id: string;
    name: string;
    size: string;
    type: "image" | "video" | "document";
    url?: string;
  }>;

  /**
   * The message this one answers. Telegram sends only the parent's id, so the
   * view resolves the rest against the loaded page — `resolved: false` means
   * the parent is older than the history in hand, not that it never existed.
   */
  replyTo?: {
    id: string | number;
    text?: string;
    senderName?: string;
    /** Kind of a media-only parent ("photo" / "video" / …), for its label. */
    mediaType?: string;
    /** False when the parent could not be found in the loaded page. */
    resolved?: boolean;
  };

  // Metadata
  isEdited?: boolean;
  editedDate?: string | Date;
}
