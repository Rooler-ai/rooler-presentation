import { showApiErrorToast, showErrorToast } from "@/shared/ui/toast-helpers";
import { X, Mail } from "lucide-react";
import { TelegramEmailBridge } from "@/features/telegram";
import { emailUpdatesSendEmailMessage } from "@/shared/api/generated/email-updates/email-updates";
import type { TelegramAttributeRead as TelegramAttribute } from "@/shared/api/generated/models";
import { getTelegramToEmailRelationship } from "../hooks/use-attribute-relationships";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { notifyChat } from "../lib/notify";

interface FloatingEmailBridgeProps {
  /** Active attribute, used to resolve the linked email account(s) */
  selectedAttribute: TelegramAttribute | null;
  /** Whether the bridge composer is expanded (vs. the small launcher button) */
  isOpen: boolean;
  /** Hide the launcher button while the message-selection toolbar is active */
  isSelectionMode: boolean;
  /** Telegram message ids whose media should be attached to the email */
  attachmentMessageIds: number[];
  sessionUuid?: string;
  chatId: number | null;
  onOpen: () => void;
  /** Collapse the bridge and clear the pending attachment selection */
  onClose: () => void;
}

/**
 * Sticky "send this chat's media to an email thread" affordance shown at the
 * bottom of the message list when the active chat has a linked email account.
 * Renders a small launcher button that expands into the TelegramEmailBridge.
 */
export function FloatingEmailBridge({
  selectedAttribute,
  isOpen,
  isSelectionMode,
  attachmentMessageIds,
  sessionUuid,
  chatId,
  onOpen,
  onClose,
}: FloatingEmailBridgeProps) {
  // Sends mail into the linked thread — `email:send`.
  const canSendEmail = useCan(PERMISSIONS.EMAIL_SEND);
  if (!selectedAttribute || !canSendEmail) return null;

  const relationship = getTelegramToEmailRelationship(selectedAttribute.entity_id);
  const hasEmailAttrs = relationship?.emailAttributes && relationship.emailAttributes.length > 0;
  if (!hasEmailAttrs) return null;

  return (
    <div className="sticky bottom-2 left-0 right-0 px-2 pointer-events-none">
      {isOpen ? (
        <div className="pointer-events-auto">
          <TelegramEmailBridge
            emailAttributes={relationship?.emailAttributes || []}
            placeholder="Send message to email..."
            attachmentMessageIds={attachmentMessageIds}
            sessionUuid={sessionUuid}
            chatId={chatId || undefined}
            onSend={async (message, selectedEmail, messageIds) => {
              try {
                // Convert plain text to HTML for email
                // Replace newlines with <br> tags and wrap in paragraphs
                const htmlContent = message
                  .split("\n\n") // Split by double newlines (paragraphs)
                  .map((paragraph) => paragraph.trim())
                  .filter((paragraph) => paragraph.length > 0)
                  .map((paragraph) => `<p>${paragraph.replace(/\n/g, "<br>")}</p>`)
                  .join("");

                // Call the bridge API
                const response = await emailUpdatesSendEmailMessage({
                  text_content: htmlContent || `<p>${message}</p>`,
                  email_attribute_uuid: selectedEmail.uuid,
                  grant_uuid: selectedEmail.grant?.uuid || "",
                  session_uuid: sessionUuid,
                  chat_id: chatId ? String(chatId) : undefined,
                  message_ids: messageIds,
                });

                if (response.success) {
                  notifyChat(
                    <>
                      Message sent to {selectedEmail.display_subject || "email thread"}{" "}
                      {response.has_attachments && messageIds && messageIds.length > 0 && (
                        <span className="ml-1">
                          {" "}
                          with {messageIds.length} attachment
                          {messageIds.length !== 1 ? "s" : ""}{" "}
                        </span>
                      )}
                    </>,
                    "success",
                  );
                } else {
                  showErrorToast(response.message || "Failed to send message");
                }
              } catch (error) {
                // Reported by the interceptor; only the user-facing side is ours.
                showApiErrorToast(error, "Could not send the message to email.");
              }

              onClose();
            }}
          />
          <button
            type="button"
            onClick={onClose}
            className="absolute -top-2 -right-0 z-10 h-6 w-6 flex items-center justify-center rounded-full bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground shadow transition-all"
            aria-label="Close email bridge"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ) : (
        !isSelectionMode && (
          <div className="flex justify-end pointer-events-auto">
            <button
              type="button"
              onClick={onOpen}
              className="h-8 w-8 flex items-center justify-center rounded-full bg-primary/80 text-primary-foreground shadow-md hover:bg-primary transition-all hover:scale-110 active:scale-95 opacity-70 hover:opacity-100"
              aria-label="Send to email"
            >
              <Mail className="h-3.5 w-3.5" />
            </button>
          </div>
        )
      )}
    </div>
  );
}
