import { useState } from "react";
import { cn } from "@/shared/lib/cn";
import { htmlToPlainText } from "@/shared/lib/html-to-text";
import { Avatar, AvatarFallback } from "@/shared/ui/components/avatar";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/shared/ui/components/context-menu";
import { Copy, Trash2, ChevronDown, ChevronRight, Reply } from "lucide-react";
import { attachmentsDownloadAttachment } from "@/shared/api/generated/attachments/attachments";
import type { ThreadEmailViewModel } from "../model/thread-messages";
import { EmailContentRenderer } from "./email-content-renderer";
import EmailAttachmentTree from "./email-attachment-tree";
import { renderEmailContent } from "../lib/render-email-content";
import { shouldGuardMessageLinks } from "../lib/message-security";
import { useReportPhishing } from "../hooks/use-message-security";
import { IconFlag02 } from "@/shared/ui/icons";
import { MessageSecurityBanner } from "./message-security-banner";

type Email = ThreadEmailViewModel;

function formatTime(date: Date): string {
  return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

function getInitials(name: string | undefined): string {
  if (!name) return "?";
  const words = name.split(" ").filter(Boolean);
  if (words.length >= 2) {
    return (words[0]?.[0] || "") + (words[1]?.[0] || "");
  }
  return name.slice(0, 2).toUpperCase();
}

interface EmailMessageRowProps {
  email: Email;
  /** Grant whose API is used to download attachments */
  grantUuid?: string;
  /** Reply to this email (parent sets reply state + focuses the composer); omitted = no Reply item. */
  onReply?: (email: Email) => void;
  onContextMenuOpenChange: (open: boolean) => void;
  /** A dialog / sheet of the row (verdict sheet, link confirm) opened or closed — the host popover stays open meanwhile. */
  onOverlayOpenChange?: (open: boolean) => void;
}

/**
 * One email in the thread: sender, collapsible To/Cc/Bcc details, HTML body,
 * timestamp, collapsible attachments, and a context menu (reply / copy / delete).
 * Owns its own details/attachments expansion state.
 */
export function EmailMessageRow({
  email,
  grantUuid,
  onReply,
  onContextMenuOpenChange,
  onOverlayOpenChange,
}: EmailMessageRowProps) {
  const [showEmailDetails, setShowEmailDetails] = useState(false);
  // Mounted here, not in the menu item: the menu unmounts its items on close.
  const reportPhishing = useReportPhishing(grantUuid);
  const [showAttachments, setShowAttachments] = useState(false);

  return (
    <div className={cn("flex gap-2", email.isUser ? "justify-end" : "justify-start")}>
      {!email.isUser && (
        <Avatar className="h-6 w-6 mt-1">
          <AvatarFallback className="text-xs bg-muted">{getInitials(email.from)}</AvatarFallback>
        </Avatar>
      )}

      <ContextMenu onOpenChange={onContextMenuOpenChange}>
        <ContextMenuTrigger asChild>
          <div
            className={cn("flex items-start gap-2", email.isUser ? "flex-row-reverse" : "flex-row")}
          >
            <div
              className={cn(
                "max-w-[80%] rounded-lg px-3 py-2",
                email.isUser ? "bg-primary text-primary-foreground ml-auto" : "bg-muted mr-auto",
              )}
            >
              <div
                className={cn(
                  "text-sm mb-1",
                  email.isUser ? "text-primary-foreground/70" : "text-muted-foreground",
                )}
              >
                <span className="font-medium text-xs opacity-70">
                  {email.isUser ? "You" : email.from}
                </span>

                {/* Show To/CC/BCC for incoming emails */}
                {!email.isUser && (
                  <div className="mt-2 space-y-1">
                    <div
                      className="flex items-center gap-1.5 cursor-pointer hover:opacity-80"
                      onClick={() => setShowEmailDetails((prev) => !prev)}
                    >
                      {showEmailDetails ? (
                        <ChevronDown className="h-3 w-3" />
                      ) : (
                        <ChevronRight className="h-3 w-3" />
                      )}
                      <span className="text-[10px] opacity-60">Email Details</span>
                    </div>

                    {showEmailDetails && (
                      <div className="ml-4 space-y-0.5 text-[10px] opacity-70">
                        {email.to && (
                          <div className="flex gap-1">
                            <span className="font-semibold">To:</span>
                            <span className="truncate">{email.to}</span>
                          </div>
                        )}
                        {email.cc && (
                          <div className="flex gap-1">
                            <span className="font-semibold">CC:</span>
                            <span className="truncate">{email.cc}</span>
                          </div>
                        )}
                        {email.bcc && (
                          <div className="flex gap-1">
                            <span className="font-semibold">BCC:</span>
                            <span className="truncate">{email.bcc}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div
                className={cn(
                  "text-sm",
                  email.isUser ? "text-primary-foreground" : "text-foreground",
                )}
              >
                {/* Mail security's warning — threads carry no `security`, the message does. */}
                {!email.isUser && (
                  <MessageSecurityBanner
                    security={email.security}
                    grantUuid={grantUuid}
                    messageId={email.id}
                    onOverlayOpenChange={onOverlayOpenChange}
                  />
                )}
                {/* Render HTML body with quoted content cleanup, otherwise fall back to JSONContent */}
                {email.body ? (
                  <EmailContentRenderer
                    htmlBody={email.body}
                    isOutgoing={email.isUser}
                    guardLinks={shouldGuardMessageLinks(email.security)}
                    onLinkConfirmOpenChange={onOverlayOpenChange}
                  />
                ) : (
                  email.content && renderEmailContent(email.content)
                )}
              </div>

              <div
                className={cn(
                  "text-xs mt-1 opacity-70",
                  email.isUser ? "text-primary-foreground/70" : "text-muted-foreground",
                )}
              >
                {formatTime(email.timestamp)}
              </div>

              {/* Attachments */}
              {email.attachments && email.attachments.length > 0 && (
                <div
                  className={cn(
                    "mt-3 pt-3",
                    email.isUser
                      ? "border-t border-primary-foreground/20"
                      : "border-t border-border",
                  )}
                >
                  <div
                    className="flex items-center gap-2 cursor-pointer mb-2"
                    onClick={() => setShowAttachments((prev) => !prev)}
                  >
                    {showAttachments ? (
                      <ChevronDown className="h-3 w-3" />
                    ) : (
                      <ChevronRight className="h-3 w-3" />
                    )}
                    <span
                      className={cn(
                        "text-xs opacity-70",
                        email.isUser ? "text-primary-foreground/70" : "text-muted-foreground",
                      )}
                    >
                      Attachments ({email.attachments.length})
                    </span>
                  </div>

                  {showAttachments && (
                    <div className="max-h-40 overflow-y-auto">
                      <EmailAttachmentTree
                        attachments={email.attachments}
                        variant={email.isUser ? "primary" : "default"}
                        readOnly={!email.isUser} // Only allow deleting attachments from user's own emails
                        onDownload={async (attachment) => {
                          if (!grantUuid) {
                            throw new Error("No email account selected");
                          }

                          // Download attachment via API
                          const blob = (await attachmentsDownloadAttachment(
                            attachment.id,
                            {
                              grant_uuid: grantUuid,
                              message_id: email.id,
                            },
                            { responseType: "blob" },
                          )) as Blob;

                          // Create download link
                          const url = window.URL.createObjectURL(blob);
                          const link = document.createElement("a");
                          link.href = url;
                          link.download = attachment.name;
                          link.click();
                          window.URL.revokeObjectURL(url);
                        }}
                        className="text-xs"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </ContextMenuTrigger>

        <ContextMenuContent className="w-48">
          {!email.isUser && onReply && (
            <>
              <ContextMenuItem onClick={() => onReply(email)}>
                <Reply className="h-4 w-4 mr-2" />
                Reply
              </ContextMenuItem>
              <ContextMenuSeparator />
            </>
          )}

          <ContextMenuItem
            onClick={() => {
              if (email.content) {
                navigator.clipboard.writeText(renderEmailContent(email.content));
              } else if (email.body) {
                navigator.clipboard.writeText(htmlToPlainText(email.body));
              }
            }}
          >
            <Copy className="h-4 w-4 mr-2" />
            Copy Text
          </ContextMenuItem>

          {!email.isUser && reportPhishing.canReport && (
            <>
              <ContextMenuSeparator />
              <ContextMenuItem
                disabled={reportPhishing.isPending}
                onClick={() => reportPhishing.report(email.id)}
              >
                <IconFlag02 className="h-4 w-4 mr-2" />
                Report as phishing
              </ContextMenuItem>
            </>
          )}

          {email.isUser && (
            <>
              <ContextMenuSeparator />
              <ContextMenuItem className="text-destructive focus:text-destructive">
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Email
              </ContextMenuItem>
            </>
          )}
        </ContextMenuContent>
      </ContextMenu>
    </div>
  );
}
