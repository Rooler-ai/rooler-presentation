import type { FileUIPart } from "ai";
import type { DeepAttachmentRead } from "@/features/deep-agent";

/**
 * One file shown inside a message bubble — the same shape whether it comes
 * from the thread's history (a persisted attachment with a download link) or
 * from the composer a moment ago (the optimistic bubble, a `data:` URL).
 */
export interface BubbleAttachment {
  id: string;
  name: string;
  mediaType: string;
  /** Empty when the file cannot be opened (no download link yet). */
  url: string;
  size?: number | null;
}

export const isImageAttachment = (attachment: BubbleAttachment) =>
  attachment.mediaType.startsWith("image/") && Boolean(attachment.url);

export function fromDeepAttachment(attachment: DeepAttachmentRead): BubbleAttachment {
  return {
    id: attachment.uuid,
    name: attachment.filename || "Attachment",
    mediaType: attachment.content_type || "application/octet-stream",
    url: attachment.download_url ?? "",
    size: attachment.file_size,
  };
}

export function fromFileUIPart(part: FileUIPart, index: number): BubbleAttachment {
  return {
    id: `pending-${index}-${part.filename ?? "file"}`,
    name: part.filename || "Attachment",
    mediaType: part.mediaType || "application/octet-stream",
    url: part.url,
  };
}

/** `2.4 MB` / `812 KB` — nothing for an unknown size. */
export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes == null || bytes < 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

/** A message between Send and the thread having it: what the optimistic bubble shows. */
export interface PendingMessage {
  text: string;
  attachments: BubbleAttachment[];
}
