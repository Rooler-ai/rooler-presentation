"use client";

import * as React from "react";
import { ArrowLeft, Check, CheckCheck, Paperclip, SendHorizonal, X } from "lucide-react";

import {
  attachmentRejection,
  formatBubbleTime,
  hasVisibleText,
  initialsOf,
  toDraft,
  useAttachmentOutbox,
  useAttachmentUpload,
  useChannelMessagesQuery,
  useDeleteMessageMutation,
  useEditMessageMutation,
  useMarkChannelReadMutation,
  useSendMessageMutation,
  type AttachmentDraft,
  type ChannelRead,
  type MessageRead,
  type ParentMessageSummary,
} from "@/features/app-chat";
import { cn } from "@/shared/lib/cn";
import { ConfirmDialog, showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
import { Spinner } from "@/shared/ui/components/spinner";

import { AppChatAttachment } from "./app-chat-attachment";
import { AppChatMessageMenu } from "./app-chat-message-menu";
import { channelTitle } from "./app-chat-channel-row";
import { AppChatPendingUpload } from "./app-chat-pending-upload";

export interface AppChatThreadProps {
  channel: ChannelRead | null;
  channelUuid: string;
  currentUserUuid: string | null;
  onBack: () => void;
}

/** A run of consecutive messages from the same sender — one timestamp below. */
interface MessageGroup {
  key: string;
  isOwn: boolean;
  sender: MessageRead["sender"];
  messages: MessageRead[];
}

function groupMessages(messages: MessageRead[], currentUserUuid: string | null): MessageGroup[] {
  const groups: MessageGroup[] = [];
  for (const message of messages) {
    const isOwn = message.sender?.uuid === currentUserUuid;
    const last = groups[groups.length - 1];
    if (last && last.sender?.uuid === message.sender?.uuid) {
      last.messages.push(message);
      continue;
    }
    groups.push({ key: message.uuid, isOwn, sender: message.sender, messages: [message] });
  }
  return groups;
}

/**
 * Conversation view (Figma 2875:67375): back arrow, the channel name as a pill
 * and the counterpart's avatar on top; grouped bubbles below — incoming grey on
 * the left, own blue on the right, with a timestamp and read state under each
 * run; composer pinned to the bottom.
 */
export function AppChatThread({
  channel,
  channelUuid,
  currentUserUuid,
  onBack,
}: AppChatThreadProps) {
  const { data, isLoading } = useChannelMessagesQuery(channelUuid);
  const markRead = useMarkChannelReadMutation();
  const sendMessage = useSendMessageMutation();

  const [draft, setDraft] = React.useState("");
  const [staged, setStaged] = React.useState<AttachmentDraft[]>([]);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const bottomRef = React.useRef<HTMLDivElement>(null);

  const deleteMessage = useDeleteMessageMutation();
  const editMessage = useEditMessageMutation();
  const [pendingDelete, setPendingDelete] = React.useState<MessageRead | null>(null);
  const [editing, setEditing] = React.useState<MessageRead | null>(null);

  const { sendAll, send: retryUpload } = useAttachmentUpload();
  const uploads = useAttachmentOutbox((state) => state.uploads);
  const pendingUploads = React.useMemo(
    () => uploads.filter((upload) => upload.channelUuid === channelUuid),
    [uploads, channelUuid],
  );

  const title = channel ? channelTitle(channel, currentUserUuid) : "";

  // The API returns newest first; the thread reads oldest → newest.
  const messages = React.useMemo(() => [...(data?.messages ?? [])].reverse(), [data?.messages]);
  const groups = React.useMemo(
    () => groupMessages(messages, currentUserUuid),
    [messages, currentUserUuid],
  );

  // Opening a channel clears its unread badge. Keyed on the uuid so switching
  // channels marks the new one, not the old one again.
  const markReadMutate = markRead.mutate;
  React.useEffect(() => {
    if (channelUuid) markReadMutate(channelUuid);
  }, [channelUuid, markReadMutate]);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, pendingUploads.length]);

  const stageFiles = (files: File[]) => {
    if (files.length === 0) return;

    // The 50 MB cap is the server's (BAC-335 B6) — checking it here turns a
    // failed upload into an instant answer.
    const accepted: File[] = [];
    for (const file of files) {
      const rejection = attachmentRejection(file);
      if (rejection) showErrorToast(rejection);
      else accepted.push(file);
    }
    if (accepted.length === 0) return;

    setStaged((prev) => [...prev, ...accepted.map(toDraft)]);
  };

  const unstage = (previewUrl: string) => {
    setStaged((prev) => {
      const target = prev.find((item) => item.previewUrl === previewUrl);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.previewUrl !== previewUrl);
    });
  };

  const startEditing = (message: MessageRead) => {
    setEditing(message);
    setStaged([]);
    setDraft(message.content);
  };

  const cancelEditing = () => {
    setEditing(null);
    setDraft("");
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    try {
      await deleteMessage.mutateAsync(target.uuid);
      showSuccessToast("Message deleted");
    } catch (error) {
      showApiErrorToast(error, "Could not delete the message.");
    }
  };

  const canSend =
    (draft.trim().length > 0 || (staged.length > 0 && !editing)) &&
    !sendMessage.isPending &&
    !editMessage.isPending;

  const handleSend = async () => {
    if (!canSend) return;

    // Editing reuses the composer; the API only takes new text, so an edit
    // never carries attachments.
    if (editing) {
      const content = draft.trim();
      const target = editing;
      cancelEditing();
      try {
        await editMessage.mutateAsync({ messageUuid: target.uuid, content });
      } catch (error) {
        setEditing(target);
        setDraft(content);
        showApiErrorToast(error, "Could not edit the message.");
      }
      return;
    }

    // The API takes one file per message, so N files become N messages and the
    // typed caption rides on the first one. Uploads run through the outbox and
    // show as pending bubbles, so the composer clears right away.
    if (staged.length > 0) {
      sendAll(channelUuid, draft.trim(), staged);
      setStaged([]);
      setDraft("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const content = draft;
    setDraft("");
    try {
      await sendMessage.mutateAsync({ channelUuid, content });
    } catch (error) {
      // Put the text back rather than losing it.
      setDraft(content);
      showApiErrorToast(error, "Could not send the message.");
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <header className="flex h-[65px] shrink-0 items-center gap-2 border-b border-line bg-surface px-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to chats"
          className="flex size-10 shrink-0 items-center justify-center rounded-[14px] border border-line bg-surface-card text-label"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex min-w-0 flex-1 items-center justify-center">
          <span className="max-w-full truncate rounded-[14px] border border-line bg-surface-card px-3 py-1.5 text-sm font-semibold text-label">
            {title}
          </span>
        </div>
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-card text-sm font-bold text-label-secondary"
          aria-hidden
        >
          {initialsOf(title)}
        </span>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
        {isLoading && messages.length === 0 ? (
          <div className="flex flex-1 items-center justify-center">
            <Spinner />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-1 items-center justify-center text-sm text-label-tertiary">
            No messages yet — say something.
          </div>
        ) : (
          groups.map((group) => (
            <MessageGroupBlock
              key={group.key}
              group={group}
              currentUserUuid={currentUserUuid}
              onEditMessage={startEditing}
              onDeleteMessage={setPendingDelete}
            />
          ))
        )}

        {pendingUploads.map((upload) => (
          <AppChatPendingUpload
            key={upload.id}
            upload={upload}
            onRetry={() => void retryUpload(upload)}
          />
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="shrink-0 border-t border-line bg-surface px-4 py-3">
        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,video/*"
            className="sr-only"
            onChange={(e) => stageFiles(Array.from(e.target.files ?? []))}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={editing !== null}
            aria-label="Attach a file"
            className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-card text-label disabled:opacity-40"
          >
            <Paperclip className="h-5 w-5" />
          </button>

          {/* Everything that describes what is about to be sent stacks in one
              column above the input, aligned with it (Figma 2882:69834). */}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {editing ? (
              <div className="flex items-center justify-between gap-3 rounded-[14px] border border-line bg-surface px-3.5 py-3">
                <span className="flex min-w-0 flex-col text-xs">
                  <span className="font-medium leading-[18px] text-accent-blue">Edit message</span>
                  <span className="truncate leading-[18px] text-label">{editing.content}</span>
                </span>
                <button
                  type="button"
                  onClick={cancelEditing}
                  aria-label="Cancel editing"
                  className="shrink-0 text-label-tertiary hover:text-label"
                >
                  <X className="size-5" />
                </button>
              </div>
            ) : null}

            {staged.length > 0 ? (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {staged.map((item) => (
                  <div
                    key={item.previewUrl}
                    className="relative size-16 shrink-0 overflow-hidden rounded-[12px] border border-line bg-surface-card"
                  >
                    {item.kind === "image" ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.previewUrl} alt="" className="size-full object-cover" />
                    ) : item.kind === "video" ? (
                      <video src={item.previewUrl} muted className="size-full object-cover" />
                    ) : (
                      <span className="flex size-full flex-col items-center justify-center gap-1 px-1 text-center">
                        <Paperclip className="h-4 w-4 text-label-tertiary" />
                        <span className="w-full truncate text-[10px] text-label-tertiary">
                          {item.name}
                        </span>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => unstage(item.previewUrl)}
                      aria-label={`Remove ${item.name}`}
                      className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-black/60 text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="flex min-w-0 items-center gap-2 rounded-full border border-line bg-surface-card px-4 py-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder="Your message…"
                className="min-w-0 flex-1 bg-transparent text-sm text-label outline-none placeholder:text-label-secondary"
              />
              <button
                type="button"
                onClick={() => void handleSend()}
                disabled={!canSend}
                aria-label="Send message"
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full text-white transition-opacity",
                  canSend ? "bg-primary" : "bg-primary/40",
                )}
              >
                {sendMessage.isPending ? (
                  <Spinner className="size-4" />
                ) : (
                  <SendHorizonal className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => (!open ? setPendingDelete(null) : undefined)}
        title="Delete selected message?"
        confirmLabel="Delete"
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}

function MessageGroupBlock({
  group,
  currentUserUuid,
  onEditMessage,
  onDeleteMessage,
}: {
  group: MessageGroup;
  currentUserUuid: string | null;
  onEditMessage: (message: MessageRead) => void;
  onDeleteMessage: (message: MessageRead) => void;
}) {
  const last = group.messages[group.messages.length - 1];
  // Read state only makes sense for our own messages — the design's double
  // check under the last bubble of a run.
  const isRead = (last?.read_count ?? 0) > 0;

  return (
    <div className={cn("flex flex-col gap-1", group.isOwn ? "items-end" : "items-start")}>
      {!group.isOwn && group.sender?.full_name ? (
        <span className="px-1 text-xs font-medium text-label-secondary">
          {group.sender.full_name}
        </span>
      ) : null}

      {group.messages.map((message) => (
        <AppChatMessageMenu
          key={message.uuid}
          message={message}
          isOwn={group.isOwn}
          onEdit={() => onEditMessage(message)}
          onDelete={() => onDeleteMessage(message)}
        >
          <MessageBubble message={message} isOwn={group.isOwn} />
        </AppChatMessageMenu>
      ))}

      <span className="flex items-center gap-1 px-1 text-[11px] text-label-tertiary">
        {formatBubbleTime(last?.created_at)}
        {last?.is_edited ? <span>· edited</span> : null}
        {group.isOwn && currentUserUuid ? (
          isRead ? (
            <CheckCheck className="h-3.5 w-3.5" aria-label="Read" />
          ) : (
            <Check className="h-3.5 w-3.5" aria-label="Sent" />
          )
        ) : null}
      </span>
    </div>
  );
}

/**
 * `props` and `ref` are spread onto the root on purpose: the context-menu
 * trigger wraps this component with `asChild` and injects its own handlers
 * (`onContextMenu`, `onPointerDown`) plus a ref through them. Dropping them
 * silently hands right-click back to the browser's native menu.
 */
function MessageBubble({
  message,
  isOwn,
  className,
  ...props
}: {
  message: MessageRead;
  isOwn: boolean;
} & React.ComponentProps<"div">) {
  // `attachments` is optional — the backend may omit it entirely.
  const attachments = message.attachments ?? [];

  return (
    <div
      {...props}
      className={cn(
        "flex max-w-[80%] flex-col gap-1",
        isOwn ? "items-end" : "items-start",
        className,
      )}
    >
      {message.parent_message ? <ReplyQuote parent={message.parent_message} isOwn={isOwn} /> : null}

      {attachments.map((attachment) => (
        <AppChatAttachment key={attachment.uuid} file={attachment} isOwn={isOwn} />
      ))}
      {/* A media-only message has no caption at all — see `hasVisibleText`. */}
      {hasVisibleText(message.content) ? (
        <p
          className={cn(
            "whitespace-pre-wrap break-words rounded-[18px] px-3.5 py-2 text-sm",
            isOwn ? "bg-primary text-white" : "bg-surface-card text-label",
          )}
        >
          {message.content}
        </p>
      ) : null}
    </div>
  );
}

/**
 * The message this one answers, drawn above it (BAC-335 bonus fix). The parent
 * ships inlined with the reply — there is no single-message endpoint to resolve
 * a uuid against, and history is paged, so the parent is usually not on screen.
 *
 * A parent deleted after the reply was sent arrives with `is_deleted` and a
 * blanked preview, deliberately: a deleted message must not keep leaking its
 * text through every reply to it. That case renders as a tombstone.
 */
function ReplyQuote({ parent, isOwn }: { parent: ParentMessageSummary; isOwn: boolean }) {
  return (
    <div
      className={cn(
        "flex max-w-full flex-col gap-0.5 rounded-[12px] border-l-2 px-2.5 py-1.5 text-xs",
        isOwn ? "border-white/60 bg-white/15 text-white" : "border-primary bg-surface-card",
      )}
    >
      <span className={cn("truncate font-medium", isOwn ? "text-white" : "text-accent-blue")}>
        {parent.sender?.full_name ?? "Unknown"}
      </span>
      <span
        className={cn(
          "truncate",
          parent.is_deleted && "italic",
          isOwn ? "text-white/80" : "text-label-secondary",
        )}
      >
        {parent.is_deleted ? "Message deleted" : parent.preview || "Attachment"}
      </span>
    </div>
  );
}
