import type { JSONContent } from "@tiptap/react";
import type { MessageSecurity } from "@/shared/api/generated/models";
import type { EmailMessage } from "./message-types";

export type ThreadEmailAttachmentView = {
  id: string;
  name: string;
  size: string;
  type: "image" | "video" | "document";
  url?: string;
  file?: File;
};

export type ThreadEmailViewModel = {
  id: string;
  subject?: string;
  content?: JSONContent;
  body?: string;
  isUser: boolean;
  timestamp: Date;
  attachments?: ThreadEmailAttachmentView[];
  to?: string;
  from?: string;
  fromEmail?: string;
  cc?: string;
  bcc?: string;
  reply_to?: string;
  reply_to_message_id?: string;
  /** Mail security's verdict on this message (`null` = not flagged). Threads carry none. */
  security?: MessageSecurity | null;
};

export function mapApiMessagesToThreadEmails(messages: EmailMessage[]): ThreadEmailViewModel[] {
  const transformed: ThreadEmailViewModel[] = messages.map((msg) => {
    const actualAttachments = msg.attachments?.filter((att) => !att.is_inline) ?? [];

    return {
      id: msg.id,
      subject: msg.subject,
      body: msg.body || msg.snippet || "",
      content: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: msg.body || msg.snippet || "",
              },
            ],
          },
        ],
      },
      isUser: false,
      timestamp: new Date(msg.date),
      from: msg.from?.[0]?.name || msg.from?.[0]?.email || "Unknown Sender",
      fromEmail: msg.from?.[0]?.email || "",
      to:
        msg.to
          ?.map((p) => p?.email || "")
          .filter(Boolean)
          .join(", ") || "",
      cc:
        msg.cc
          ?.map((p) => p?.email || "")
          .filter(Boolean)
          .join(", ") || "",
      bcc:
        msg.bcc
          ?.map((p) => p?.email || "")
          .filter(Boolean)
          .join(", ") || "",
      reply_to:
        msg.reply_to
          ?.map((p) => p?.email || "")
          .filter(Boolean)
          .join(", ") || "",
      reply_to_message_id: msg.id,
      security: msg.security,
      attachments:
        actualAttachments.length > 0
          ? actualAttachments.map((att) => ({
              id: att.id,
              name: att.filename,
              size: `${(att.size / 1024).toFixed(2)} KB`,
              type: att.content_type.startsWith("image/")
                ? ("image" as const)
                : att.content_type.startsWith("video/")
                  ? ("video" as const)
                  : ("document" as const),
              url: att.content,
            }))
          : undefined,
    };
  });

  return transformed.reverse();
}
