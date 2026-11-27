"use client";

import React, { useRef, useState } from "react";
import { notifyChat } from "../lib/notify";
import { showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { cn } from "@/shared/lib/cn";
import { ArrowUp, Paperclip, Image, Video, FileText, X } from "lucide-react";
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
import { TelegramMentionPopover, useMentionState, useSendMessage } from "@/features/telegram";
import type {
  TelegramSessionInfo,
  ParticipantInfo as ChatParticipant,
} from "@/shared/api/generated/models";
import type { Message } from "../model/message";
import { convertEditorHtmlToTelegram } from "../lib/telegram-format";

interface MessageComposerProps {
  /** Active Telegram session (null when none connected) */
  activeSession: TelegramSessionInfo | null;
  /** Currently open chat ID (null when none selected) */
  activeChatId: number | null;
  /** Message being replied to, rendered as a preview above the input */
  replyingTo: Message | null;
  /** Lifted setter — the message list also sets this from its Reply action */
  setReplyingTo: (message: Message | null) => void;
  /** Scrolls the message list to the latest message after a successful send */
  scrollToBottom: () => void;
}

/**
 * Message input for the live-board Telegram chat: rich-text editor (kibo-ui),
 * @mentions, attachments (file picker + clipboard paste), reply preview, and send.
 *
 * Owns its own composer state; the only lifted dependency is `replyingTo`, which
 * is shared with the message list's Reply context-menu action.
 */
export function MessageComposer({
  activeSession,
  activeChatId,
  replyingTo,
  setReplyingTo,
  scrollToBottom,
}: MessageComposerProps) {
  const sendMessage = useSendMessage();
  const mentionState = useMentionState(activeChatId);

  const [newMessage, setNewMessage] = useState("");
  const [hasEditorContent, setHasEditorContent] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [pendingAttachments, setPendingAttachments] = useState<File[]>([]);
  const [isSending, setIsSending] = useState(false);

  const editorRef = useRef<Editor | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSendMessage = async () => {
    // Get message text from editor or fallback to newMessage
    const messageText = editor ? editor.getText().trim() : newMessage.trim();

    // Allow sending if there's text OR attachments
    if (
      (!messageText && pendingAttachments.length === 0) ||
      !activeSession ||
      !activeChatId ||
      isSending
    ) {
      return;
    }

    setIsSending(true);

    try {
      // Get reply_to_message_id if replying
      const replyToMessageId = replyingTo ? Number(replyingTo.id) : undefined;

      // Convert TipTap HTML to Telegram-compatible format
      // TipTap uses <p> and <br> which Telegram doesn't handle well
      // We convert to text with newlines while preserving supported tags like <b>, <i>, <u>, etc.
      let messageContent = messageText
        ? editor
          ? convertEditorHtmlToTelegram(editor.getHTML())
          : messageText
        : undefined;

      // Convert @mentions for users without usernames to HTML inline mentions
      // This replaces @Name with <a href="tg://user?id=123">Name</a>
      if (messageContent && mentionState.hasPendingMentions()) {
        messageContent = mentionState.convertMentionsToHtml(messageContent);
      }

      // Use 'html' parse mode to support formatting tags like <b>, <i>, <u> and inline mentions
      const parseMode = messageText && editor ? "html" : undefined;

      // Send message via API
      await sendMessage(
        activeSession.uuid,
        activeChatId,
        messageContent || null, // Send null if only attachments
        {
          reply_to_message_id: replyToMessageId,
          parse_mode: parseMode as "html" | "markdown" | undefined,
          files: pendingAttachments.length > 0 ? pendingAttachments : undefined,
        },
      );

      // Clear input, attachments, reply state, and pending mentions on success
      if (editor) {
        editor.commands.clearContent();
      }
      setNewMessage("");
      setHasEditorContent(false);
      setPendingAttachments([]);
      setReplyingTo(null);
      mentionState.clearPendingMentions();

      // Show success toast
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

  const handleCancelReply = () => {
    setReplyingTo(null);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (files.length > 0) {
      setPendingAttachments((prev) => [...prev, ...files]);
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const removeAttachment = (index: number) => {
    setPendingAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="p-4 border-t border-border relative">
      {/* Attachments Preview */}
      {pendingAttachments.length > 0 && (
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
              const FileIcon =
                fileType === "image" ? Image : fileType === "video" ? Video : FileText;
              return (
                <div
                  key={index}
                  className="flex items-center gap-2 bg-background border border-border rounded px-2 py-1.5 text-xs"
                >
                  <FileIcon className="h-4 w-4" />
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

      {/* Same composer grammar as MessagingComposer (Figma 2875:67777):
          attach circle · pill editor with the round send docked inside. */}
      <div className="flex gap-2 items-end">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Attach files"
          className="flex size-12 shrink-0 items-center justify-center rounded-full border border-line bg-surface-card text-label"
        >
          <Paperclip className="h-6 w-6" />
        </button>
        <div className="relative flex-1">
          {/* Telegram Mention Popover */}
          <TelegramMentionPopover
            chatId={activeChatId}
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

              // Calculate start position in document (accounting for prosemirror offsets)
              // We need to find the @ in the document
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

              // Close the mention popover
              mentionState.closeMention();
            }}
            onClose={mentionState.closeMention}
            className="bottom-full mb-2"
          />

          {/* Figma 2882:69930 — while replying, the composer grows a shell and
              the input becomes a pill inside it, so the quote reads as part of
              the message being written rather than as a banner floating above
              it. With nothing quoted the shell IS the pill, as before. */}
          <div
            className={cn(
              "border border-line focus-within:border-primary/50",
              replyingTo ? "rounded-[25px] bg-surface" : "rounded-3xl bg-surface-card",
            )}
          >
            {replyingTo ? (
              <div className="flex items-center justify-between gap-2 px-3.5 py-3">
                <div className="flex min-w-0 flex-col text-xs leading-[18px] font-medium">
                  <span className="text-accent-blue">
                    Replying to{" "}
                    {replyingTo.senderName || (replyingTo.isUser ? "yourself" : "Unknown")}
                  </span>
                  <span className="truncate text-label">
                    {replyingTo.type === "text"
                      ? replyingTo.text
                      : replyingTo.fileName || replyingTo.type}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCancelReply}
                  aria-label="Cancel reply"
                  className="shrink-0 text-label-secondary hover:text-label"
                >
                  <X className="size-5" />
                </button>
              </div>
            ) : null}

            <div className={cn(replyingTo && "rounded-full border border-line bg-surface-card")}>
              <EditorProvider
                placeholder="Type your message..."
                onUpdate={({ editor: updatedEditor }) => {
                  setHasEditorContent(!updatedEditor.isEmpty);

                  // Check for @ mention
                  if (activeChatId) {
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
                          // Generate a filename for the pasted image
                          const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
                          const extension = file.type.split("/")[1] || "png";
                          // Use globalThis.File to avoid shadowing from lucide-react File icon
                          const namedFile = new globalThis.File(
                            [file],
                            `screenshot-${timestamp}.${extension}`,
                            { type: file.type },
                          );

                          setPendingAttachments((prev) => [...prev, namedFile]);
                        }
                      });

                      // Show toast notification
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
                      // Don't prevent default here - the popover will handle it
                      return false;
                    }

                    // Send message on Enter (without Shift)
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      handleSendMessage();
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
          </div>

          {/* Round send button docked inside the pill's right edge */}
          <Button
            size="icon"
            onClick={handleSendMessage}
            disabled={isSending || (!hasEditorContent && pendingAttachments.length === 0)}
            aria-label="Send message"
            className="absolute bottom-1.5 right-1.5 z-10 size-9 rounded-full bg-primary text-white hover:bg-primary/90 disabled:opacity-100 disabled:bg-primary-disabled"
          >
            {isSending ? <Spinner className="h-4 w-4" /> : <ArrowUp className="h-5 w-5" />}
          </Button>

          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*,.pdf,.doc,.docx,.txt,.xlsx,.pptx"
            onChange={handleFileUpload}
            className="hidden"
            multiple
          />
        </div>
      </div>
    </div>
  );
}
