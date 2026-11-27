import React from "react";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { ArrowUp, X, Paperclip } from "lucide-react";
import {
  EditorProvider,
  EditorBubbleMenu,
  EditorSelector,
  EditorFormatBold,
  EditorFormatItalic,
  EditorFormatUnderline,
  EditorFormatStrike,
  EditorLinkSelector,
  EditorClearFormatting,
  type Editor,
} from "@/shared/ui/components/kibo-ui/editor";
import {
  useActiveTelegramSession,
  useSendMessage,
  refreshTelegramDialogs,
  getRememberedTelegramEntity,
  useMentionState,
  TelegramMentionPopover,
} from "@/features/telegram";
import { useEmailGrants } from "@/entities/email";
import type { ParticipantInfo as ChatParticipant } from "@/shared/api/generated/models";
import type { GenericMessage } from "../model/generic-message";
import { EmailRecipientsEditor, type EmailRecipients } from "./email-recipients-editor";
import { convertEditorHtmlToTelegram } from "../lib/telegram-format";
import { getSenderName, getFileIcon } from "../lib/message-format";
import { notifyChat } from "../lib/notify";
import { breadcrumb, httpStatusOf } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";

interface MessagingComposerProps {
  dialogId?: number | null;
  threadId?: string | null;
  grantUuid?: string | null;
  /** Thread messages, used to seed reply recipients and the reply-to target */
  emailMessages: GenericMessage[];
  /** Refresh the thread after an email send (composer stays decoupled from the list) */
  reloadEmailMessages: () => Promise<void>;
  /** Lifted reply target — the message list's Reply action also sets this */
  replyingTo: GenericMessage | null;
  setReplyingTo: (message: GenericMessage | null) => void;
  /** Lifted edit target — set by the message list's Edit action (Figma 2882:69834) */
  editingMessage?: GenericMessage | null;
  onCancelEdit?: () => void;
  /** Persist the edited text; the view clears the edit target on success */
  onSubmitEdit?: (newText: string) => Promise<void>;
  /** Scroll the message list to the latest message after sending */
  scrollToBottom: () => void;
  allowAttachments?: boolean;
  placeholder?: string;
}

/**
 * Message composer for the generic chat view. Handles both Telegram (rich text +
 * @mentions + attachments) and Email (recipients editor, HTML body) sending, then
 * clears itself; on email send it refreshes via `reloadEmailMessages`.
 *
 * Editing a message runs through here too (Figma 2882:69834, same flow as App
 * chat): the target's text is loaded into the editor, a labelled bar sits above
 * the input, and the send button saves the edit instead of sending a message.
 */
export function MessagingComposer({
  dialogId,
  threadId,
  grantUuid,
  emailMessages,
  reloadEmailMessages,
  replyingTo,
  setReplyingTo,
  editingMessage = null,
  onCancelEdit,
  onSubmitEdit,
  scrollToBottom,
  allowAttachments = true,
  placeholder = "Type your message...",
}: MessagingComposerProps) {
  const isEmailMode = !!threadId;
  const isTelegramMode = !!dialogId;

  const activeSession = useActiveTelegramSession();
  const sendMessageFn = useSendMessage();
  const mentionState = useMentionState(dialogId ?? null);
  const grants = useEmailGrants();

  const [editor, setEditor] = React.useState<Editor | null>(null);
  const [hasEditorContent, setHasEditorContent] = React.useState(false);
  const editorRef = React.useRef<Editor | null>(null);
  const [isSending, setIsSending] = React.useState(false);
  const [pendingAttachments, setPendingAttachments] = React.useState<File[]>([]);
  const [emailRecipients, setEmailRecipients] = React.useState<EmailRecipients | null>(null);
  const [showEmailRecipients, setShowEmailRecipients] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Initialize email recipients when user starts typing in email mode
  React.useEffect(() => {
    if (isEmailMode && hasEditorContent && !emailRecipients && emailMessages.length > 0) {
      const currentGrant = grants.find((g) => g.uuid === grantUuid);
      const currentUserEmail = currentGrant?.authenticated_email;

      // Get all unique participants from the thread (excluding current user)
      const allParticipants = new Map<string, { name?: string; email: string }>();

      emailMessages.forEach((msg) => {
        if (msg.fromEmail && msg.fromEmail !== currentUserEmail) {
          allParticipants.set(msg.fromEmail, { name: msg.from, email: msg.fromEmail });
        }
        (msg.to || []).forEach((participant) => {
          if (participant.email !== currentUserEmail) {
            allParticipants.set(participant.email, participant);
          }
        });
        (msg.cc || []).forEach((participant) => {
          if (participant.email !== currentUserEmail) {
            allParticipants.set(participant.email, participant);
          }
        });
        (msg.bcc || []).forEach((participant) => {
          if (participant.email !== currentUserEmail) {
            allParticipants.set(participant.email, participant);
          }
        });
      });

      // Latest incoming message provides reply_to and subject
      const latestIncomingMessage = emailMessages.find((m) => !m.isOutgoing);

      setEmailRecipients({
        to: Array.from(allParticipants.values()),
        cc: [],
        bcc: [],
        from: currentUserEmail ? { email: currentUserEmail, name: currentUserEmail } : undefined,
        reply_to: latestIncomingMessage?.replyToEmail
          ? [{ email: latestIncomingMessage.replyToEmail }]
          : undefined,
        subject: latestIncomingMessage?.subject || "",
      });
      setShowEmailRecipients(true);
    }
  }, [isEmailMode, hasEditorContent, emailRecipients, emailMessages, grantUuid, grants]);

  // The edit target owns the editor while it is set: entering edit mode seeds
  // the current text, leaving it (save or cancel) empties the composer.
  React.useEffect(() => {
    if (!editor) return;
    if (editingMessage) {
      editor.commands.setContent(editingMessage.text || "");
      setHasEditorContent(Boolean(editingMessage.text));
      editor.commands.focus("end");
    } else {
      editor.commands.clearContent();
      setHasEditorContent(false);
    }
  }, [editor, editingMessage]);

  const handleEditMessage = async () => {
    if (!editor || !onSubmitEdit || isSending) return;

    const newText = convertEditorHtmlToTelegram(editor.getHTML()).trim();
    if (!newText) return;

    setIsSending(true);
    try {
      await onSubmitEdit(newText);
      notifyChat(<>Message edited successfully</>, "success");
    } catch (error) {
      // Reported by the interceptor / store; the edit stays open with its text (F051).
      showApiErrorToast(error, "Could not edit the message.");
    } finally {
      setIsSending(false);
    }
  };

  const handleSendMessage = async () => {
    // An edit reuses the same input and the same send button.
    if (editingMessage) {
      await handleEditMessage();
      return;
    }

    const messageText = editor ? editor.getText().trim() : "";

    // Validation based on mode
    if (isEmailMode) {
      if (!messageText || !threadId || !grantUuid || isSending) {
        return;
      }
    } else {
      if (
        (!messageText && pendingAttachments.length === 0) ||
        !activeSession ||
        !dialogId ||
        isSending
      ) {
        return;
      }
    }

    // Set sending state IMMEDIATELY for instant UI feedback
    setIsSending(true);

    try {
      if (isEmailMode && threadId && grantUuid) {
        // EMAIL SENDING LOGIC
        const { emailMessagesClient } = await import("@/features/email/lib/email-messages-client");

        // Get HTML content from editor
        const htmlBody = editor ? editor.getHTML() : messageText;

        // Use the recipients from state, or fall back to the original message
        const originalMessage = emailMessages.find((m) => !m.isOutgoing);
        const recipientsToUse = emailRecipients || {
          to: originalMessage?.to || [],
          cc: originalMessage?.cc || [],
          bcc: originalMessage?.bcc || [],
          reply_to: originalMessage?.replyToEmail
            ? [{ email: originalMessage.replyToEmail }]
            : undefined,
          subject: originalMessage?.subject || "",
        };

        await emailMessagesClient.sendMessage({
          grant_uuid: grantUuid,
          to: recipientsToUse.to,
          cc: recipientsToUse.cc && recipientsToUse.cc.length > 0 ? recipientsToUse.cc : undefined,
          bcc:
            recipientsToUse.bcc && recipientsToUse.bcc.length > 0 ? recipientsToUse.bcc : undefined,
          reply_to: recipientsToUse.reply_to,
          subject: recipientsToUse.subject || "",
          body: htmlBody,
          reply_to_message_id: originalMessage?.id as string,
          files: pendingAttachments.length > 0 ? pendingAttachments : undefined,
        });

        // Clear input and all email-specific state on success
        if (editor) {
          editor.commands.clearContent();
        }
        setHasEditorContent(false);
        setEmailRecipients(null);
        setShowEmailRecipients(false);
        setReplyingTo(null);
        setPendingAttachments([]);

        // Reload messages to show the sent email
        await reloadEmailMessages();
      } else {
        // TELEGRAM SENDING LOGIC
        if (!activeSession || !dialogId) return;

        // Convert TipTap HTML to Telegram-compatible format
        let messageContent = messageText
          ? editor
            ? convertEditorHtmlToTelegram(editor.getHTML())
            : messageText
          : undefined;

        // Convert @mentions for users without usernames to HTML inline mentions
        if (messageContent && mentionState.hasPendingMentions()) {
          messageContent = mentionState.convertMentionsToHtml(messageContent);
        }

        // Use 'html' parse mode to support formatting tags and inline mentions
        const parseMode = messageText && editor ? ("html" as const) : undefined;

        // A chat opened from a username lookup does not exist for Telegram
        // yet — sending to its numeric id fails with "Could not find chat or
        // user". Address the first message to the username instead; the id
        // works from the second message on, once Telegram has the peer.
        const rememberedPeer = getRememberedTelegramEntity(dialogId)?.username;

        await sendMessageFn(activeSession.uuid, dialogId, messageContent || null, {
          reply_to_message_id: replyingTo ? Number(replyingTo.id) : undefined,
          parse_mode: parseMode,
          files: pendingAttachments.length > 0 ? pendingAttachments : undefined,
          peer: rememberedPeer ? `@${rememberedPeer}` : undefined,
        });

        // The first message is what turns a looked-up account into a real
        // conversation — pull the dialog list so it stops being invisible.
        if (rememberedPeer) {
          // Best-effort refresh: the message is already sent, and the
          // interceptor reports the HTTP side — trail only.
          void refreshTelegramDialogs(activeSession.uuid).catch((err: unknown) => {
            breadcrumb(
              "telegram.dialogs",
              "refresh after first message failed",
              { status: httpStatusOf(err) },
              "warning",
            );
          });
        }

        // Clear input, attachments, reply state, and pending mentions on success
        if (editor) {
          editor.commands.clearContent();
        }
        setHasEditorContent(false);
        setPendingAttachments([]);
        setReplyingTo(null);
        mentionState.clearPendingMentions();
      }

      notifyChat(<>Message sent successfully</>, "success");

      // Scroll to bottom to show the new message
      setTimeout(() => {
        scrollToBottom();
      }, 100);
    } catch (error) {
      // Reported by the interceptor / store; the draft stays in the editor (F051).
      showApiErrorToast(error, "Could not send the message.");
    } finally {
      setIsSending(false);
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (files.length > 0) {
      setPendingAttachments((prev) => [...prev, ...files]);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const removeAttachment = (index: number) => {
    setPendingAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="p-4 border-t border-border shrink-0">
      {/* Email Recipients Editor (only shown in email mode when user starts typing) */}
      {isEmailMode && showEmailRecipients && emailRecipients && (
        <EmailRecipientsEditor
          recipients={emailRecipients}
          onChange={setEmailRecipients}
          onClose={() => setShowEmailRecipients(false)}
        />
      )}

      {/* Attachments Preview */}
      {allowAttachments && pendingAttachments.length > 0 && (
        <div className="mb-3 p-3 bg-muted rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <Paperclip className="h-3 w-3 text-muted-foreground" />
            <span className="text-xs text-muted-foreground font-medium">
              {pendingAttachments.length} file{pendingAttachments.length > 1 ? "s" : ""} attached
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {pendingAttachments.map((file, index) => {
              const fileType = file.type.startsWith("image/")
                ? "image"
                : file.type.startsWith("video/")
                  ? "video"
                  : "document";
              return (
                <div
                  key={index}
                  className="flex items-center gap-2 bg-background border border-border rounded px-2 py-1.5 text-xs"
                >
                  {getFileIcon(fileType)}
                  <span className="truncate max-w-[150px]">{file.name}</span>
                  <span className="text-muted-foreground">
                    ({(file.size / (1024 * 1024)).toFixed(1)} MB)
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-4 w-4 ml-1"
                    onClick={() => removeAttachment(index)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Input (Figma 2875:67777): attach circle · pill editor with the round
          send button docked inside its right edge */}
      <div className="flex gap-2 items-end">
        {allowAttachments && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach files"
            disabled={!!editingMessage}
            className="flex size-12 shrink-0 items-center justify-center rounded-full border border-line bg-surface-card text-label disabled:opacity-40"
          >
            <Paperclip className="h-6 w-6" />
          </button>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {/* Edit banner — sits directly above the input it is editing */}
          {editingMessage && (
            <ComposerContextBanner
              label="Edit message"
              preview={editingMessage.text || "Media"}
              onDismiss={() => onCancelEdit?.()}
              dismissLabel="Cancel editing"
            />
          )}

          {/* Reply banner — the same shell as Edit (Figma 2882:69930), because
              both answer the same question: what is this draft attached to.
              Never both at once: editing replaces the send flow entirely. */}
          {!editingMessage && replyingTo && (
            <ComposerContextBanner
              label={`Replying to ${getSenderName(replyingTo)}`}
              preview={replyingTo.text || "Media"}
              onDismiss={() => setReplyingTo(null)}
              dismissLabel="Cancel reply"
            />
          )}

          <div className="relative">
            {/* Telegram Mention Popover */}
            {isTelegramMode && (
              <TelegramMentionPopover
                chatId={dialogId}
                query={mentionState.query}
                isVisible={mentionState.isActive}
                onSelect={(participant: ChatParticipant) => {
                  if (!editor || mentionState.mentionStartIndex === null) return;

                  // Get the mention text to insert (display-friendly @Name)
                  const mentionText = mentionState.getMentionText(participant);

                  // Track mention for HTML conversion if user has no username
                  if (mentionState.requiresHtmlMention(participant)) {
                    mentionState.addPendingMention(participant);
                  }

                  // Calculate the end position (current cursor position)
                  const endPos = editor.state.selection.from;

                  // Find the @ in the document (accounting for prosemirror offsets)
                  const doc = editor.state.doc;
                  let textPos = 0;
                  let atNodePos = 0;

                  doc.descendants((node, pos) => {
                    if (node.isText) {
                      const nodeText = node.text || "";
                      const atIndex = nodeText.lastIndexOf("@");
                      if (atIndex !== -1 && textPos + atIndex <= mentionState.mentionStartIndex!) {
                        atNodePos = pos + atIndex;
                      }
                      textPos += nodeText.length;
                    }
                    return true;
                  });

                  // Replace the @query with the mention text
                  editor
                    .chain()
                    .focus()
                    .deleteRange({ from: atNodePos, to: endPos })
                    .insertContent(mentionText)
                    .run();

                  mentionState.closeMention();
                }}
                onClose={mentionState.closeMention}
                className="bottom-full mb-2"
              />
            )}

            <div className="rounded-3xl border border-line bg-surface-card focus-within:border-primary/50">
              <EditorProvider
                placeholder={placeholder}
                onUpdate={({ editor: updatedEditor }) => {
                  setHasEditorContent(!updatedEditor.isEmpty);

                  // Check for @ mention in Telegram mode
                  if (isTelegramMode && dialogId) {
                    const text = updatedEditor.getText();
                    const cursorPosition = updatedEditor.state.selection.from - 1; // -1 for prosemirror offset
                    mentionState.checkForMention(text, cursorPosition);
                  }
                }}
                onCreate={({ editor: newEditor }) => {
                  setEditor(newEditor);
                  editorRef.current = newEditor;
                }}
                className="prose prose-sm max-w-none text-sm [&_.ProseMirror]:outline-none [&_.ProseMirror]:min-h-[40px] [&_.ProseMirror]:max-h-[100px] [&_.ProseMirror]:overflow-y-auto"
                editorProps={{
                  attributes: {
                    class: "py-3 pl-4 pr-14 focus:outline-none",
                  },
                  handlePaste: (view, event) => {
                    // Handle pasting images from clipboard (e.g., screenshots)
                    const clipboardData = event.clipboardData;
                    if (!clipboardData) return false;

                    const items = Array.from(clipboardData.items);
                    const imageItems = items.filter((item) => item.type.startsWith("image/"));

                    if (imageItems.length > 0) {
                      event.preventDefault();

                      imageItems.forEach((item) => {
                        const file = item.getAsFile();
                        if (file) {
                          const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
                          const extension = file.type.split("/")[1] || "png";
                          const namedFile = new globalThis.File(
                            [file],
                            `screenshot-${timestamp}.${extension}`,
                            { type: file.type },
                          );
                          setPendingAttachments((prev) => [...prev, namedFile]);
                        }
                      });

                      notifyChat(<>Image pasted from clipboard</>, "success");
                      return true;
                    }

                    return false;
                  },
                  handleKeyDown: (view, event) => {
                    // Let mention popover handle keyboard events when active
                    if (
                      mentionState.isActive &&
                      ["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape"].includes(event.key)
                    ) {
                      return false;
                    }

                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      handleSendMessage();
                      return true;
                    }
                    if (event.key === "Escape" && editingMessage) {
                      event.preventDefault();
                      onCancelEdit?.();
                      return true;
                    }
                    return false;
                  },
                }}
              >
                <EditorBubbleMenu>
                  <EditorSelector title="Format">
                    <EditorFormatBold />
                    <EditorFormatItalic />
                    <EditorFormatUnderline />
                    <EditorFormatStrike />
                  </EditorSelector>
                  <EditorLinkSelector />
                  <EditorClearFormatting />
                </EditorBubbleMenu>
              </EditorProvider>
            </div>

            {/* Round send button docked inside the pill's right edge */}
            <Button
              size="icon"
              onClick={handleSendMessage}
              disabled={
                isSending ||
                (editingMessage
                  ? !hasEditorContent
                  : !hasEditorContent && pendingAttachments.length === 0)
              }
              aria-label="Send message"
              className="absolute bottom-1.5 right-1.5 z-10 size-9 rounded-full bg-primary text-white hover:bg-primary/90 disabled:opacity-100 disabled:bg-primary-disabled"
            >
              {isSending ? <Spinner className="h-4 w-4" /> : <ArrowUp className="h-5 w-5" />}
            </Button>

            {/* Hidden file input */}
            {allowAttachments && (
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*,.pdf,.doc,.docx,.txt,.xlsx,.pptx"
                onChange={handleFileUpload}
                className="hidden"
                multiple
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * The "this draft is attached to something" strip above the composer input
 * (Figma 2882:69930) — a blue label naming the relationship, the quoted line
 * under it, and an X that severs it. Shared by Reply and Edit so the two are
 * the same object with a different word.
 */
function ComposerContextBanner({
  label,
  preview,
  onDismiss,
  dismissLabel,
}: {
  label: string;
  preview: string;
  onDismiss: () => void;
  dismissLabel: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-[14px] border border-line bg-surface px-3.5 py-3">
      <span className="flex min-w-0 flex-col text-xs">
        <span className="font-medium leading-[18px] text-accent-blue">{label}</span>
        <span className="truncate leading-[18px] text-label">{preview}</span>
      </span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={dismissLabel}
        className="shrink-0 text-label-tertiary hover:text-label"
      >
        <X className="size-5" />
      </button>
    </div>
  );
}
