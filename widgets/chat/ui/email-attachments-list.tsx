import { useState } from "react";
import { Image, Video, FileText, Download } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { attachmentsDownloadAttachment } from "@/shared/api/generated/attachments/attachments";
import { logger } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";
import type { GenericMessage } from "../model/generic-message";
import { notifyChat } from "../lib/notify";

type EmailAttachment = NonNullable<GenericMessage["attachments"]>[number];

interface EmailAttachmentsListProps {
  attachments: EmailAttachment[];
  grantUuid?: string | null;
  messageId: string | number;
}

/**
 * List of downloadable email attachments. Each row downloads its blob on click
 * and shows a spinner while in flight; the in-flight set is owned locally.
 */
export function EmailAttachmentsList({
  attachments,
  grantUuid,
  messageId,
}: EmailAttachmentsListProps) {
  const [downloading, setDownloading] = useState<Set<string>>(new Set());

  if (attachments.length === 0) return null;

  const handleDownload = async (att: EmailAttachment) => {
    if (!grantUuid || downloading.has(att.id)) return;

    setDownloading((prev) => new Set(prev).add(att.id));

    try {
      // Download attachment via API
      const blob = (await attachmentsDownloadAttachment(
        att.id,
        {
          grant_uuid: grantUuid,
          message_id: String(messageId),
        },
        { responseType: "blob" },
      )) as Blob;

      // Create download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = att.name;
      link.click();
      window.URL.revokeObjectURL(url);

      notifyChat(<>Attachment downloaded successfully</>, "success");
    } catch (error) {
      // No-op for the HTTP failure (interceptor); the only report for the blob / link step.
      logger.captureException(error, {
        source: "chat/email-attachment-download",
        attachmentId: att.id,
      });
      showApiErrorToast(error, "Could not download the attachment.");
    } finally {
      setDownloading((prev) => {
        const next = new Set(prev);
        next.delete(att.id);
        return next;
      });
    }
  };

  return (
    <div className="mb-3 border rounded-lg p-2 space-y-2">
      <div className="text-xs font-medium text-muted-foreground">
        {attachments.length} {attachments.length === 1 ? "Attachment" : "Attachments"}
      </div>
      {attachments.map((att) => (
        <div
          key={att.id}
          className="flex items-center gap-2 p-2 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
        >
          <div className="flex items-center justify-center h-8 w-8 rounded bg-primary/10 shrink-0">
            {att.type === "image" && <Image className="h-4 w-4 text-primary" />}
            {att.type === "video" && <Video className="h-4 w-4 text-primary" />}
            {att.type === "document" && <FileText className="h-4 w-4 text-primary" />}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-medium truncate">{att.name}</div>
            <div className="text-[10px] text-muted-foreground">{att.size}</div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 shrink-0"
            disabled={downloading.has(att.id)}
            onClick={(e) => {
              e.stopPropagation();
              handleDownload(att);
            }}
          >
            {downloading.has(att.id) ? (
              <Spinner className="h-3 w-3" />
            ) : (
              <Download className="h-3 w-3" />
            )}
          </Button>
        </div>
      ))}
    </div>
  );
}
