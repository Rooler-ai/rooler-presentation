/**
 * UI-side message shape used by the chat component (reply preview, edit flow).
 * Distinct from the API `MessageInfo` model — only the fields the UI needs.
 */
export interface Message {
  id: string;
  text?: string;
  isUser: boolean;
  timestamp: Date;
  type: "text" | "image" | "video" | "document";
  fileUrl?: string;
  fileName?: string;
  fileSize?: string;
  isEditing?: boolean;
  /** Name of the sender */
  senderName?: string;
  replyTo?: {
    id: string;
    text?: string;
    fileName?: string;
    type: "text" | "image" | "video" | "document";
  };
}
