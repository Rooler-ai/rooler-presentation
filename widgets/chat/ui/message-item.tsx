import React from "react";
import { notifyChat } from "../lib/notify";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  CHAT_MESSAGE_REHYPE_PLUGINS,
  chatMessageUrlTransform,
} from "@/widgets/chat/lib/message-markdown";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/shared/ui/components/context-menu";
import { CheckCheck, Edit3, Download, Copy, Trash2, Reply, Check, Pin, PinOff } from "lucide-react";
import type { MessageInfo as TelegramApiMessage } from "@/shared/api/generated/models";
import { MediaDisplay } from "./media-display";
import { isWithinTelegramEditWindow } from "../lib/telegram-format";

interface MessageItemProps {
  message: TelegramApiMessage;
  /** Whether the chat is in multi-select mode (shows checkboxes) */
  isSelectionMode: boolean;
  /** Whether this message is currently selected */
  isSelected: boolean;
  /** Whether pin/unpin is available (false for search-result rows) */
  isPinnable: boolean;
  /** Whether this row is currently being edited inline */
  isEditing: boolean;
  /** Draft text for the inline editor (only meaningful while editing) */
  editingText: string;
  /** Whether an edit is being persisted */
  isSaving: boolean;
  /** Cached media URLs keyed by message id */
  mediaUrls: Map<number, string>;
  onContextMenuOpenChange: (open: boolean) => void;
  onToggleSelect: (messageId: number) => void;
  onEnterSelectionMode: (messageId: number) => void;
  onStartEdit: (messageId: number, text: string) => void;
  onChangeEditText: (text: string) => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onReply: (message: TelegramApiMessage) => void;
  /**
   * The message this one answers, already resolved from the loaded page.
   * `MessageInfo` carries only `reply_to_message_id` — there is no endpoint
   * that fetches one message by id — so the parent is looked up in the chat's
   * own store and arrives here or not at all.
   */
  replyToMessage?: TelegramApiMessage | null;
  /** Scrolls the list to the quoted message; omitted when it is not loaded. */
  onJumpToMessage?: (messageId: number) => void;
  onPin: (messageId: number) => void;
  onUnpin: (messageId: number) => void;
  onDownloadMedia: (
    messageId: number,
    openInNewTab?: boolean,
  ) => Promise<string | null | undefined>;
  onDelete: (messageId: number) => void;
}

/**
 * A single message row in the Telegram chat: sender, media, markdown text,
 * inline edit mode, and a context menu (reply / download / edit / copy /
 * pin / select / delete). Bubble grammar mirrors MessagingMessageRow (Figma
 * 2875:67374). Used for both regular messages and search results.
 */
export function MessageItem({
  message,
  isSelectionMode,
  isSelected,
  isPinnable,
  isEditing,
  editingText,
  isSaving,
  mediaUrls,
  onContextMenuOpenChange,
  onToggleSelect,
  onEnterSelectionMode,
  onStartEdit,
  onChangeEditText,
  onCancelEdit,
  onSaveEdit,
  onReply,
  replyToMessage,
  onJumpToMessage,
  onPin,
  onUnpin,
  onDownloadMedia,
  onDelete,
}: MessageItemProps) {
  // Get sender display name
  const senderName = message.is_outgoing
    ? "You"
    : message.sender_first_name
      ? `${message.sender_first_name}${message.sender_last_name ? " " + message.sender_last_name : ""}`
      : message.sender_username || "Unknown";

  // Format date and time
  const messageDate = new Date(message.date);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  let dateTimeString = "";
  if (messageDate.toDateString() === today.toDateString()) {
    // Today - just show time
    dateTimeString = messageDate.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } else if (messageDate.toDateString() === yesterday.toDateString()) {
    // Yesterday - show "Yesterday" + time
    dateTimeString =
      "Yesterday " +
      messageDate.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  } else {
    // Older - show date + time
    dateTimeString =
      messageDate.toLocaleDateString("en-US", { month: "short", day: "numeric" }) +
      " " +
      messageDate.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  }

  return (
    <ContextMenu onOpenChange={onContextMenuOpenChange}>
      <ContextMenuTrigger asChild>
        <div
          id={`message-${message.message_id}`}
          className={cn(
            "flex gap-2 items-start w-full group",
            message.is_outgoing ? "justify-end" : "justify-start",
          )}
        >
          {/* For outgoing: Checkbox FIRST (far left of the group) */}
          {message.is_outgoing && isSelectionMode && (
            <Checkbox
              checked={isSelected}
              onCheckedChange={() => onToggleSelect(message.message_id)}
              className="mt-2"
              onClick={(e) => e.stopPropagation()}
            />
          )}

          {/* For outgoing: Edit button before message (48h limit) */}
          {message.is_outgoing &&
            message.text &&
            !isEditing &&
            isWithinTelegramEditWindow(message.date) && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 mt-1 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={(e) => {
                  e.stopPropagation();
                  onStartEdit(message.message_id, message.text || "");
                }}
              >
                <Edit3 className="h-4 w-4" />
              </Button>
            )}

          {/* Message content wrapper — same bubble grammar as MessagingMessageRow
              (Figma 2875:67374): the chat view is identical everywhere. */}
          <div
            className={cn(
              "flex flex-col gap-0.5 max-w-[450px]",
              message.is_outgoing ? "items-end" : "items-start",
            )}
          >
            {/* Sender name */}
            {!message.is_outgoing && (
              <span className="text-xs font-semibold text-label-secondary px-1">{senderName}</span>
            )}

            <div
              className={cn(
                "rounded-[14px] text-sm font-medium leading-[22px] relative",
                message.has_media && !message.text && !isEditing
                  ? "p-0.5"
                  : /* Figma tightens the bubble when a quote rides inside it
                       (2960:76062 is 12/8 against the plain bubble's 16/10). */
                    message.reply_to_message_id && !isEditing
                    ? "px-3 py-2"
                    : "px-4 py-2.5",
                message.is_outgoing ? "bg-primary text-white" : "bg-surface-card text-label",
              )}
            >
              {/* Editing Mode */}
              {isEditing ? (
                <div className="space-y-2">
                  <Textarea
                    value={editingText}
                    onChange={(e) => onChangeEditText(e.target.value)}
                    className="min-h-[60px] min-w-[300px]  text-sm resize-none scrollbar-hide focus-visible:ring-0 focus-visible:ring-offset-0 p-0 bg-transparent"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        // TODO: Implement save edit API call
                        onCancelEdit();
                      } else if (e.key === "Escape") {
                        onCancelEdit();
                      }
                    }}
                  />
                  <div className="flex gap-2 justify-end">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCancelEdit();
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSaveEdit();
                      }}
                      disabled={!editingText.trim() || isSaving}
                    >
                      <Check className="h-4 w-4 mr-1" />
                      {isSaving ? "Saving..." : "Save"}
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  {/* The message being answered, above this one's own content
                      (Figma 2960:76088). Drawn from `reply_to_message_id`, so a
                      reply reads as a reply even when the parent has scrolled
                      out of the loaded page. */}
                  {message.reply_to_message_id ? (
                    <ReplyQuote
                      parent={replyToMessage ?? null}
                      isOutgoing={message.is_outgoing}
                      onJump={
                        replyToMessage && onJumpToMessage
                          ? () => onJumpToMessage(replyToMessage.message_id)
                          : undefined
                      }
                    />
                  ) : null}

                  {/* Media attachment - show if has_media */}
                  {message.has_media && (
                    <div className="mb-2">
                      <MediaDisplay
                        message={message}
                        mediaUrls={mediaUrls}
                        handleDownloadMedia={onDownloadMedia}
                      />
                    </div>
                  )}

                  {/* Message text with markdown support */}
                  {message.text ? (
                    <div className="prose prose-sm dark:prose-invert max-w-none">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        rehypePlugins={CHAT_MESSAGE_REHYPE_PLUGINS}
                        urlTransform={chatMessageUrlTransform}
                        components={{
                          a: ({ href, children }) => (
                            <a
                              href={href}
                              className="text-blue-500 hover:text-blue-600 font-medium no-underline"
                              target={href?.startsWith("tg://") ? undefined : "_blank"}
                              rel={href?.startsWith("tg://") ? undefined : "noopener noreferrer"}
                            >
                              {children}
                            </a>
                          ),
                        }}
                      >
                        {message.text}
                      </ReactMarkdown>
                    </div>
                  ) : !message.has_media ? (
                    <span className="text-xs opacity-70 italic">Empty message</span>
                  ) : null}
                </>
              )}
            </div>

            {/* Date and Timestamp — under the bubble; delivered checks on outgoing */}
            {!isEditing && (
              <span className="flex items-center gap-1 text-xs leading-4 font-medium text-label-tertiary">
                {dateTimeString}
                {message.is_outgoing && <CheckCheck className="h-4 w-4" aria-label="Sent" />}
              </span>
            )}
          </div>

          {/* For incoming: Checkbox LAST (far right) */}
          {!message.is_outgoing && isSelectionMode && (
            <Checkbox
              checked={isSelected}
              onCheckedChange={() => onToggleSelect(message.message_id)}
              className="mt-2"
              onClick={(e) => e.stopPropagation()}
            />
          )}
        </div>
      </ContextMenuTrigger>

      {/* Context Menu */}
      <ContextMenuContent>
        <ContextMenuItem onClick={() => onReply(message)}>
          <Reply className="h-4 w-4 mr-2" />
          Reply
        </ContextMenuItem>

        {message.has_media && (
          <ContextMenuItem
            onClick={() => {
              // TODO: Implement download functionality
            }}
          >
            <Download className="h-4 w-4 mr-2" />
            Download
          </ContextMenuItem>
        )}

        {message.is_outgoing && message.text && isWithinTelegramEditWindow(message.date) && (
          <ContextMenuItem onClick={() => onStartEdit(message.message_id, message.text || "")}>
            <Edit3 className="h-4 w-4 mr-2" />
            Edit
          </ContextMenuItem>
        )}

        <ContextMenuItem
          onClick={() => {
            if (message.text) {
              navigator.clipboard.writeText(message.text);
              notifyChat(<>Message copied to clipboard</>, "success");
            }
          }}
        >
          <Copy className="h-4 w-4 mr-2" />
          Copy Text
        </ContextMenuItem>

        <ContextMenuSeparator />

        {isPinnable &&
          (message.is_pinned ? (
            <ContextMenuItem onClick={() => onUnpin(message.message_id)}>
              <PinOff className="h-4 w-4 mr-2" />
              Unpin Message
            </ContextMenuItem>
          ) : (
            <ContextMenuItem onClick={() => onPin(message.message_id)}>
              <Pin className="h-4 w-4 mr-2" />
              Pin Message
            </ContextMenuItem>
          ))}

        <ContextMenuItem onClick={() => onEnterSelectionMode(message.message_id)}>
          <Check className="h-4 w-4 mr-2" />
          Select
        </ContextMenuItem>

        {message.is_outgoing && (
          <ContextMenuItem
            className="text-destructive focus:text-destructive"
            onClick={() => onDelete(message.message_id)}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete
          </ContextMenuItem>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}

/** What a media-only parent is called in a quote — Telegram shows the kind. */
const MEDIA_LABELS: Record<string, string> = {
  photo: "Photo",
  video: "Video",
  audio: "Audio",
  voice: "Voice message",
  document: "Document",
};

/**
 * The quoted parent inside a reply's own bubble (Figma 2960:76088): a tinted
 * plate with a 3px rule down its left edge, riding above the message text.
 *
 * Only the parent's text is shown, the way Figma draws it. `MessageInfo` never
 * inlines the parent, so it is resolved against the loaded page and can legally
 * be missing — a reply to a message that has scrolled out of history still
 * renders the plate, because dropping it would silently turn a reply into an
 * ordinary message.
 */
function ReplyQuote({
  parent,
  isOutgoing,
  onJump,
}: {
  parent: TelegramApiMessage | null;
  isOutgoing: boolean;
  onJump?: () => void;
}) {
  const preview = parent
    ? parent.text?.trim() ||
      (parent.has_media ? (MEDIA_LABELS[parent.media_type ?? ""] ?? "Attachment") : "Message")
    : "Original message";

  return (
    <button
      type="button"
      onClick={onJump}
      disabled={!onJump}
      title={onJump ? "Jump to the quoted message" : undefined}
      className={cn(
        // 14/22 regular, matching the message text it sits above.
        /* `min-w-full` + `max-w-[263px]`: the cap limits what the quote
           contributes to the bubble's width, so a long quoted message
           truncates instead of stretching the bubble and dragging a two-word
           reply along with it. `min-width` still wins over `max-width`, so the
           plate fills the bubble whenever the reply itself is the wider one.
           263px is Figma's plate (2960:76088). */
        "mb-0.5 flex min-w-full max-w-[263px] items-center rounded-[12px] border-l-[3px] px-4 py-2 text-left text-sm leading-[22px] font-normal",
        onJump && "cursor-pointer",
        // White on the blue bubble, brand blue on the grey one — the rule has
        // to read against whichever fill it lands on.
        isOutgoing
          ? "border-white/70 bg-white/10 text-white"
          : "border-primary bg-surface text-label",
      )}
    >
      <span className={cn("truncate", !parent && "italic opacity-70")}>{preview}</span>
    </button>
  );
}
