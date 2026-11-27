"use client";

import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import { logger } from "@/shared/lib";

import React, { useState } from "react";
import {
  RiFileLine,
  RiFileTextLine,
  RiImageLine,
  RiDownloadLine,
  RiDeleteBinLine,
} from "@remixicon/react";
import { Loader2, InfoIcon } from "lucide-react";
import { toast } from "sonner";

interface EmailAttachment {
  id: string;
  name: string;
  size: string;
  type: "image" | "video" | "document";
  url?: string;
}

interface EmailAttachmentTreeProps {
  attachments: EmailAttachment[];
  onDownload?: (attachment: EmailAttachment) => void;
  onDelete?: (attachmentId: string) => void;
  className?: string;
  variant?: "default" | "primary"; // For different backgrounds
  readOnly?: boolean; // If true, hide delete button
}

// Helper function to get icon based on file type
function getFileIcon(type: string, className: string) {
  switch (type) {
    case "image":
      return <RiImageLine className={className} />;
    case "video":
      return <RiImageLine className={className} />;
    case "document":
      return <RiFileTextLine className={className} />;
    default:
      return <RiFileLine className={className} />;
  }
}

export default function EmailAttachmentTree({
  attachments,
  onDownload,
  onDelete,
  className = "",
  variant = "default",
  readOnly = false,
}: EmailAttachmentTreeProps) {
  const [downloadingFiles, setDownloadingFiles] = useState<Set<string>>(new Set());
  const [deletingFiles, setDeletingFiles] = useState<Set<string>>(new Set());

  // Handle file download
  const handleDownload = async (attachment: EmailAttachment) => {
    if (downloadingFiles.has(attachment.id)) return;

    setDownloadingFiles((prev) => new Set(prev).add(attachment.id));

    try {
      if (onDownload) {
        await onDownload(attachment);
      } else {
        // Default download behavior - open in new tab if URL exists
        if (attachment.url) {
          window.open(attachment.url, "_blank");
        }
      }

      // Show success toast
      toast.custom(() => (
        <div className="rounded-md border border-blue-500/50 px-4 py-3 text-blue-600 bg-background shadow-lg">
          <p className="text-sm">
            <InfoIcon
              className="me-3 -mt-0.5 inline-flex opacity-60"
              size={16}
              aria-hidden="true"
            />
            Opening file...
          </p>
        </div>
      ));
    } catch (error: unknown) {
      // The interceptor already reported an HTTP failure (no-op here); this is
      // the only report for a local throw (window.open, blob handling).
      logger.captureException(error, { source: "email-attachment-tree/download" });
      showApiErrorToast(error, "Could not download the file. Please try again.");
    } finally {
      setDownloadingFiles((prev) => {
        const next = new Set(prev);
        next.delete(attachment.id);
        return next;
      });
    }
  };

  // Handle file deletion
  const handleDelete = async (attachmentId: string) => {
    if (deletingFiles.has(attachmentId) || readOnly) return;

    setDeletingFiles((prev) => new Set(prev).add(attachmentId));

    try {
      if (onDelete) {
        await onDelete(attachmentId);
      }

      // Show success toast
      toast.custom(() => (
        <div className="rounded-md border border-green-500/50 px-4 py-3 text-green-600 bg-background shadow-lg">
          <p className="text-sm">
            <InfoIcon
              className="me-3 -mt-0.5 inline-flex opacity-60"
              size={16}
              aria-hidden="true"
            />
            Attachment removed successfully.
          </p>
        </div>
      ));
    } catch (error: unknown) {
      logger.captureException(error, { source: "email-attachment-tree/delete" });
      showApiErrorToast(error, "Could not remove the attachment. Please try again.");
    } finally {
      setDeletingFiles((prev) => {
        const next = new Set(prev);
        next.delete(attachmentId);
        return next;
      });
    }
  };

  if (!attachments.length) {
    return (
      <div className="flex items-center justify-center h-20 text-muted-foreground text-sm">
        No attachments
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <div className="space-y-1">
        {attachments.map((attachment) => (
          <div
            key={attachment.id}
            className={`flex items-center justify-between px-3 py-2 rounded-md group ${
              variant === "primary"
                ? "bg-transparent hover:bg-primary-foreground/10"
                : "hover:bg-accent"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {getFileIcon(
                attachment.type,
                variant === "primary"
                  ? "text-primary-foreground/70 size-4 shrink-0"
                  : "text-muted-foreground size-4 shrink-0",
              )}
              <div className="flex flex-col min-w-0">
                <span
                  className={`text-sm font-medium truncate ${variant === "primary" ? "text-primary-foreground" : ""}`}
                >
                  {attachment.name}
                </span>
                <span
                  className={`text-xs ${variant === "primary" ? "text-primary-foreground/70" : "text-muted-foreground"}`}
                >
                  {attachment.size}
                </span>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
              {/* Download button */}
              <button
                type="button"
                className={`inline-flex items-center justify-center h-7 w-7 rounded cursor-pointer ${
                  variant === "primary"
                    ? "hover:bg-primary-foreground/20 text-primary-foreground"
                    : "hover:bg-accent"
                } ${downloadingFiles.has(attachment.id) ? "opacity-50 cursor-not-allowed" : ""}`}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!downloadingFiles.has(attachment.id)) {
                    handleDownload(attachment);
                  }
                }}
                disabled={downloadingFiles.has(attachment.id)}
                aria-label="Download"
                title={downloadingFiles.has(attachment.id) ? "Downloading..." : "Download file"}
              >
                {downloadingFiles.has(attachment.id) ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RiDownloadLine className="h-3.5 w-3.5" />
                )}
              </button>

              {/* Delete button - only show if not readOnly */}
              {!readOnly && (
                <button
                  type="button"
                  className={`inline-flex items-center justify-center h-7 w-7 rounded cursor-pointer ${
                    variant === "primary"
                      ? "hover:bg-primary-foreground/20 text-primary-foreground hover:text-primary-foreground"
                      : "hover:bg-accent text-destructive hover:text-destructive"
                  } ${deletingFiles.has(attachment.id) ? "opacity-50 cursor-not-allowed" : ""}`}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!deletingFiles.has(attachment.id)) {
                      handleDelete(attachment.id);
                    }
                  }}
                  disabled={deletingFiles.has(attachment.id)}
                  aria-label="Delete"
                  title={deletingFiles.has(attachment.id) ? "Deleting..." : "Delete attachment"}
                >
                  {deletingFiles.has(attachment.id) ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RiDeleteBinLine className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
