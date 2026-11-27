import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  CHAT_MESSAGE_REHYPE_PLUGINS,
  chatMessageUrlTransform,
} from "@/widgets/chat/lib/message-markdown";
import { cn } from "@/shared/lib/cn";
import { Checkbox } from "@/shared/ui/components/checkbox";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/shared/ui/components/context-menu";
import { Pencil, Reply, Download, Copy, Check, Trash2 } from "lucide-react";
import {
  EmailContentRenderer,
  MessageSecurityBanner,
  shouldGuardMessageLinks,
  useReportPhishing,
} from "@/features/email";
import type { MessageSecurity } from "@/shared/api/generated/models";
import { IconFlag02 } from "@/shared/ui/icons";
import type { GenericMessage } from "../model/generic-message";
import { TelegramMediaDisplay } from "./telegram-media-display";
import { EmailMediaAttachment } from "./email-media-attachment";
import { EmailMessageDetails } from "./email-message-details";
import { EmailAttachmentsList } from "./email-attachments-list";
import { isWithinTelegramEditWindow } from "../lib/telegram-format";
import { getSenderName, formatMessageDate } from "../lib/message-format";

interface MessagingMessageRowProps {
  message: GenericMessage;
  isEmailMode: boolean;
  isTelegramMode: boolean;
  isSelectionMode: boolean;
  isSelected: boolean;
  allowSelection: boolean;
  allowEdit: boolean;
  allowReply: boolean;
  allowDelete: boolean;
  showSenderName: boolean;
  maxMessageWidth: string;
  grantUuid?: string | null;
  mediaUrls: Map<number, string>;
  onContextMenuOpenChange?: (open: boolean) => void;
  /** Email: a release / block from the mail-security banner changed this message's verdict. */
  onSecurityChange?: (messageId: string, security: MessageSecurity) => void;
  onToggleSelect: (messageId: string) => void;
  onEnterSelectionMode: (messageId: string) => void;
  /** Open the composer in edit mode for this message (Telegram only) */
  onStartEdit?: (message: GenericMessage) => void;
  onReply: (message: GenericMessage) => void;
  /** Scroll the list to a quoted message; only offered when it is loaded */
  onJumpToMessage?: (messageId: string | number) => void;
  /** Ask to delete this message; the view owns the confirmation */
  onDelete?: (message: GenericMessage) => void;
  /** Telegram media loader (used by TelegramMediaDisplay) */
  onTelegramDownloadMedia: (
    messageId: number,
    openInNewTab?: boolean,
  ) => Promise<string | null | undefined>;
  /** Generic download (email media + context-menu Download) */
  onDownloadMedia?: (messageId: string | number) => Promise<void>;
  onPreviewPdf: (url: string) => void;
}

/**
 * One message row in the generic MessagingView — renders both Telegram and Email
 * messages: optional selection checkbox, media, markdown/HTML body, and a
 * context menu; timestamp (+ delivered checks for outgoing) sits under the
 * bubble per Figma 2875:67374.
 *
 * Editing is NOT inline (Figma 2882:67829 / 2882:69834, same as App chat): the
 * bubble carries no hover pencil, the context menu's Edit hands the message up
 * to the composer, and the draft is typed there.
 */
export function MessagingMessageRow({
  message,
  isEmailMode,
  isTelegramMode,
  isSelectionMode,
  isSelected,
  allowSelection,
  allowEdit,
  allowReply,
  allowDelete,
  showSenderName,
  maxMessageWidth,
  grantUuid,
  mediaUrls,
  onContextMenuOpenChange,
  onSecurityChange,
  onToggleSelect,
  onEnterSelectionMode,
  onStartEdit,
  onReply,
  onJumpToMessage,
  onDelete,
  onTelegramDownloadMedia,
  onDownloadMedia,
  onPreviewPdf,
}: MessagingMessageRowProps) {
  const senderName = getSenderName(message);
  const dateTimeString = formatMessageDate(message.date);
  const messageId = String(message.id);
  /* Mail security applies to incoming email only. The report hook is mounted
     here, not in the menu item: the menu unmounts its items on close. */
  const isIncomingEmail = isEmailMode && !message.isOutgoing;
  const reportPhishing = useReportPhishing(isIncomingEmail ? (grantUuid ?? undefined) : undefined);

  /**
   * Opening another dismissable layer (the delete confirmation, the composer's
   * edit mode) from inside a closing menu stacks two of them in the same tick
   * and leaves the panel unclickable. Letting the menu finish first keeps them
   * apart — same guard as the App chat menu.
   */
  const afterClose = (action: () => void) => () => {
    window.setTimeout(action, 0);
  };

  return (
    /*
     * `modal={false}` is load-bearing. A modal Radix menu locks
     * `pointer-events` on <body> and unlocks it on close — but deleting a
     * message unmounts this row while its menu is still closing, so the
     * cleanup never runs and the whole chat stays frozen. Without the lock
     * there is nothing left to restore.
     */
    <ContextMenu modal={false} onOpenChange={onContextMenuOpenChange}>
      <ContextMenuTrigger asChild>
        <div
          /* Scroll anchor for the reply quotes — clicking one jumps here. */
          id={`message-${messageId}`}
          className={cn(
            "flex gap-2 items-start w-full group",
            message.isOutgoing ? "justify-end" : "justify-start",
          )}
        >
          {/* Outgoing: Checkbox first (Telegram only) */}
          {isTelegramMode && message.isOutgoing && isSelectionMode && allowSelection && (
            <Checkbox
              checked={isSelected}
              onCheckedChange={() => onToggleSelect(messageId)}
              className="mt-2"
              onClick={(e) => e.stopPropagation()}
            />
          )}

          {/* Message content — bubble + timestamp row beneath (Figma 2875:67718/67727) */}
          <div
            className={cn(
              "flex flex-col gap-0.5",
              message.isOutgoing ? "items-end" : "items-start",
            )}
            style={{ maxWidth: maxMessageWidth }}
          >
            {/* Sender name */}
            {!message.isOutgoing && showSenderName && (
              <span className="text-xs font-semibold text-label-secondary px-1">{senderName}</span>
            )}

            <div
              className={cn(
                "rounded-[14px] text-sm font-medium leading-[22px] relative",
                message.hasMedia && !message.text
                  ? "p-0.5"
                  : /* Figma tightens the bubble when a quote rides inside it
                       (2960:76062 is 12/8 against the plain bubble's 16/10) —
                       the quote plate carries its own padding, and stacking
                       both reads as a hole between the two. */
                    message.replyTo
                    ? "px-3 py-2"
                    : "px-4 py-2.5",
                message.isOutgoing ? "bg-primary text-white" : "bg-surface-card text-label",
              )}
            >
              {/* The message being answered, above this one's own content
                  (Figma 2960:76088). Drawn from `replyTo` whether or not the
                  parent resolved — dropping it would silently turn a reply
                  into an ordinary message. */}
              {message.replyTo ? (
                <ReplyQuote
                  parent={message.replyTo}
                  isOutgoing={message.isOutgoing}
                  onJump={
                    message.replyTo.resolved && onJumpToMessage
                      ? () => onJumpToMessage(message.replyTo!.id)
                      : undefined
                  }
                />
              ) : null}

              {/* Media attachment - TelegramMediaDisplay for Telegram, simple chip for Email */}
              {message.hasMedia && !isEmailMode && (
                <TelegramMediaDisplay
                  message={message}
                  mediaUrls={mediaUrls}
                  onDownloadMedia={onTelegramDownloadMedia}
                  onPreviewPdf={onPreviewPdf}
                />
              )}

              {message.hasMedia && isEmailMode && (
                <EmailMediaAttachment message={message} onDownloadMedia={onDownloadMedia} />
              )}

              {/* Email details (to/cc/bcc) - collapsible */}
              {isEmailMode && <EmailMessageDetails message={message} />}

              {/* Email attachments */}
              {isEmailMode && message.attachments && message.attachments.length > 0 && (
                <EmailAttachmentsList
                  attachments={message.attachments}
                  grantUuid={grantUuid}
                  messageId={message.id}
                />
              )}

              {/* Message text - HTML for emails, Markdown for Telegram */}
              {/* Mail security's warning — sits right above the email body. */}
              {isIncomingEmail && (
                <MessageSecurityBanner
                  security={message.security}
                  grantUuid={grantUuid ?? undefined}
                  messageId={messageId}
                  onSecurityChange={
                    onSecurityChange
                      ? (security) => onSecurityChange(messageId, security)
                      : undefined
                  }
                />
              )}

              {isEmailMode && message.htmlBody ? (
                <EmailContentRenderer
                  htmlBody={message.htmlBody}
                  isOutgoing={message.isOutgoing}
                  guardLinks={isIncomingEmail && shouldGuardMessageLinks(message.security)}
                />
              ) : message.text ? (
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
              ) : !message.hasMedia ? (
                <span className="text-xs opacity-70 italic">Empty message</span>
              ) : null}
            </div>

            {/* Date and Timestamp — under the bubble; delivered double-check on outgoing */}
            <span className="flex items-center gap-1 text-xs leading-4 font-medium text-label-tertiary">
              {dateTimeString}
              {message.isEdited && " (edited)"}
              {/* Single check = sent. NOT a double check: neither Telegram nor
                  email tells us whether the other side has read the message
                  (`MessageInfo.is_read` stays false for outgoing messages and
                  there is no read event), so ✓✓ would be a claim we cannot
                  back. Restore it only once the API reports read state. */}
              {message.isOutgoing && <Check className="h-4 w-4" aria-label="Sent" />}
            </span>
          </div>

          {/* Incoming: Checkbox last (Telegram only) */}
          {isTelegramMode && !message.isOutgoing && isSelectionMode && allowSelection && (
            <Checkbox
              checked={isSelected}
              onCheckedChange={() => onToggleSelect(messageId)}
              className="mt-2"
              onClick={(e) => e.stopPropagation()}
            />
          )}
        </div>
      </ContextMenuTrigger>

      {/* Context Menu — same shell as the App chat menu (Figma 2882:67829) */}
      <ContextMenuContent className="w-[170px] rounded-[20px] p-2.5">
        {allowReply && (
          <ContextMenuItem onClick={() => onReply(message)} className="gap-2">
            <Reply className="size-[18px]" />
            Reply
          </ContextMenuItem>
        )}

        {message.hasMedia && onDownloadMedia && (
          <ContextMenuItem onClick={() => onDownloadMedia(message.id)} className="gap-2">
            <Download className="size-[18px]" />
            Download
          </ContextMenuItem>
        )}

        {!isEmailMode &&
          message.isOutgoing &&
          message.text &&
          allowEdit &&
          onStartEdit &&
          isWithinTelegramEditWindow(message.date) && (
            <ContextMenuItem onSelect={afterClose(() => onStartEdit(message))} className="gap-2">
              <Pencil className="size-[18px]" />
              Edit
            </ContextMenuItem>
          )}

        <ContextMenuItem
          className="gap-2"
          onClick={() => {
            if (message.text) {
              navigator.clipboard.writeText(message.text);
            }
          }}
        >
          <Copy className="size-[18px]" />
          Copy text
        </ContextMenuItem>

        {isIncomingEmail && reportPhishing.canReport && (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem
              className="gap-2"
              disabled={reportPhishing.isPending}
              onClick={() => reportPhishing.report(messageId)}
            >
              <IconFlag02 className="size-[18px]" />
              Report as phishing
            </ContextMenuItem>
          </>
        )}

        {/* Select option - for Telegram mode, always available */}
        {isTelegramMode && allowSelection && (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem onClick={() => onEnterSelectionMode(messageId)} className="gap-2">
              <Check className="size-[18px]" />
              Select
            </ContextMenuItem>
          </>
        )}

        {message.isOutgoing && allowDelete && onDelete && (
          <ContextMenuItem
            className="gap-2 text-accent-red focus:text-accent-red"
            onSelect={afterClose(() => onDelete(message))}
          >
            <Trash2 className="size-[18px]" />
            Delete
          </ContextMenuItem>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}

/** What a media-only parent is called in a quote — Telegram names the kind. */
const REPLY_MEDIA_LABELS: Record<string, string> = {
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
 * Telegram sends only the parent's id, so `MessagingView` resolves the rest
 * against the loaded page. An unresolved parent still gets a plate — a reply
 * that renders like an ordinary message is worse than one whose quote reads
 * "Original message".
 */
function ReplyQuote({
  parent,
  isOutgoing,
  onJump,
}: {
  parent: NonNullable<GenericMessage["replyTo"]>;
  isOutgoing: boolean;
  onJump?: () => void;
}) {
  const missing = parent.resolved === false;
  const preview = missing
    ? "Original message"
    : parent.text?.trim() ||
      (parent.mediaType ? (REPLY_MEDIA_LABELS[parent.mediaType] ?? "Attachment") : "Message");

  return (
    <button
      type="button"
      onClick={onJump}
      disabled={!onJump}
      title={onJump ? "Jump to the quoted message" : undefined}
      className={cn(
        // 14/22 regular, matching the message text it sits above.
        /* `min-w-full` + `max-w-[263px]`: the cap limits what the quote
           contributes to the bubble's width — a long quoted message truncates
           instead of stretching the bubble to its 450px ceiling and dragging
           a two-word reply along with it. `min-width` still wins over
           `max-width` in CSS, so the plate fills the bubble whenever the reply
           itself is the wider one. 263px is Figma's plate (2960:76088). */
        "mb-0.5 flex min-w-full max-w-[263px] items-center rounded-[12px] border-l-[3px] px-4 py-2 text-left text-sm leading-[22px] font-normal",
        onJump && "cursor-pointer",
        // White on the blue bubble, brand blue on the grey one — the rule has
        // to read against whichever fill it lands on.
        isOutgoing
          ? "border-white/70 bg-white/10 text-white"
          : "border-primary bg-surface text-label",
      )}
    >
      {/* Text only, the way Figma draws it (2882:69842) — the plate sits inside
          the sender's own bubble, so a name line would repeat what the bubble
          side already says. */}
      <span className={cn("max-w-full truncate", missing && "italic opacity-70")}>{preview}</span>
    </button>
  );
}
