"use client";

import React from "react";
import { MessagingMessageRow } from "./messaging-message-row";
import { MessagingComposer } from "./messaging-composer";
import { useEmailThreadMessages } from "../hooks/use-email-thread-messages";
import type { GenericMessage } from "../model/generic-message";
import { notifyChat } from "../lib/notify";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { ConfirmDialog, showApiErrorToast } from "@/shared/ui";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";

import {
  useTelegramChatMessages,
  useActiveTelegramSession,
  useGetDialogById,
  useEditMessage,
  useDeleteMessages,
} from "@/features/telegram";
import {
  telegramMessagingSearchInChat,
  telegramMessagingDownloadFile,
} from "@/shared/api/generated/telegram-messaging/telegram-messaging";
import { markTelegramMessagesAsRead } from "@/features/telegram";
import type { SearchResult as SearchInChatResult } from "@/shared/api/generated/models";

import { ArrowDown, FileIcon } from "lucide-react";
import { Spinner } from "@/shared/ui/components/spinner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/shared/ui/components/sheet";

/**
 * Generic message interface - can represent Telegram, Email, or any chat message
 */

/**
 * Selection state exposed to parent components
 */
export interface MessagingSelectionState {
  isSelectionMode: boolean;
  selectedCount: number;
  selectedMessageIds: number[];
  onExitSelectionMode: () => void;
  onForwardMessages?: () => void;
  onDeleteSelectedMessages?: () => void;
  onCreateLoadFromMessages?: () => void;
}

/**
 * Props for the messaging view component
 */
export interface MessagingViewProps {
  // Data source - provide EITHER dialogId (for Telegram) OR threadId (for Email)
  dialogId?: number | null;
  threadId?: string | null;
  grantUuid?: string | null; // Required for email threads

  // Optional message actions (if not provided, uses internal handlers)
  /** Persist an edit; Telegram falls back to the messaging API + a refetch. */
  onEditMessage?: (messageId: string | number, newText: string) => Promise<void>;
  onDeleteMessage?: (messageId: string | number) => Promise<void>;
  onDownloadMedia?: (messageId: string | number) => Promise<void>;

  // Selection mode (can be controlled externally or managed internally)
  isSelectionMode?: boolean;
  selectedMessages?: Set<string>;
  onToggleSelection?: (messageId: string) => void;
  onEnterSelectionMode?: (messageId: string) => void;
  onExitSelectionMode?: () => void;
  onForwardMessages?: () => void;
  onDeleteSelectedMessages?: () => void;

  // Selection state callback - called when internal selection changes (Telegram only)
  // This is called whenever selection state changes, allowing parent to render controls
  onSelectionChange?: (selectionState: MessagingSelectionState | null) => void;

  // Create load from selected messages callback (Telegram only)
  onCreateLoadFromMessages?: (messageIds: number[]) => void;

  // UI state
  contextMenuOpen?: boolean;
  onContextMenuOpenChange?: (open: boolean) => void;

  // Customization
  placeholder?: string;
  maxMessageWidth?: string;
  showSenderName?: boolean;
  allowEdit?: boolean;
  allowDelete?: boolean;
  allowReply?: boolean;
  allowSelection?: boolean;
  allowAttachments?: boolean;

  // Search (controlled from parent)
  searchQuery?: string;
  onClearSearch?: () => void;

  // Loading state component
  loadingComponent?: React.ReactNode;
  emptyComponent?: React.ReactNode;
}

/**
 * Reusable messaging view component
 * Works with Telegram, Email, or any chat system
 * Handles all message loading and sending internally
 */
export function MessagingView({
  dialogId,
  threadId,
  grantUuid,
  onEditMessage,
  onDeleteMessage,
  onDownloadMedia,
  isSelectionMode = false,
  selectedMessages = new Set(),
  onToggleSelection,
  onEnterSelectionMode,
  onExitSelectionMode,
  onForwardMessages,
  onDeleteSelectedMessages,
  onSelectionChange,
  onCreateLoadFromMessages,
  contextMenuOpen: _contextMenuOpen = false,
  onContextMenuOpenChange,
  placeholder = "Type your message...",
  maxMessageWidth = "450px",
  showSenderName = true,
  allowEdit = true,
  allowDelete = true,
  allowReply = true,
  allowSelection = true,
  allowAttachments = true,
  searchQuery = "",
  onClearSearch: _onClearSearch,
  loadingComponent,
  emptyComponent,
}: MessagingViewProps) {
  // Determine if we're in Telegram or Email mode
  const isEmailMode = !!threadId;
  const isTelegramMode = !!dialogId;
  // Replying to / changing mail goes through the provider — `email:send`.
  // Without it an email thread is read-only (no composer, no reply/edit/delete).
  const canSendEmail = useCan(PERMISSIONS.EMAIL_SEND);
  const isEmailReadOnly = isEmailMode && !canSendEmail;

  // Internal selection state (used when external props are not provided)
  const [internalIsSelectionMode, setInternalIsSelectionMode] = React.useState(false);
  const [internalSelectedMessages, setInternalSelectedMessages] = React.useState<Set<string>>(
    new Set(),
  );

  // Use internal state if external props are not provided (for Telegram mode only)
  const effectiveIsSelectionMode = isTelegramMode
    ? onToggleSelection
      ? isSelectionMode
      : internalIsSelectionMode
    : isSelectionMode;
  const effectiveSelectedMessages = isTelegramMode
    ? onToggleSelection
      ? selectedMessages
      : internalSelectedMessages
    : selectedMessages;

  // Internal selection handlers
  const handleToggleSelection = React.useCallback(
    (messageId: string) => {
      if (onToggleSelection) {
        onToggleSelection(messageId);
      } else {
        setInternalSelectedMessages((prev) => {
          const newSet = new Set(prev);
          if (newSet.has(messageId)) {
            newSet.delete(messageId);
          } else {
            newSet.add(messageId);
          }
          return newSet;
        });
      }
    },
    [onToggleSelection],
  );

  const handleEnterSelectionMode = React.useCallback(
    (messageId: string) => {
      if (onEnterSelectionMode) {
        onEnterSelectionMode(messageId);
      } else {
        setInternalIsSelectionMode(true);
        setInternalSelectedMessages(new Set([messageId]));
      }
    },
    [onEnterSelectionMode],
  );

  const handleExitSelectionMode = React.useCallback(() => {
    if (onExitSelectionMode) {
      onExitSelectionMode();
    } else {
      setInternalIsSelectionMode(false);
      setInternalSelectedMessages(new Set());
    }
  }, [onExitSelectionMode]);

  // Helper to get selected message IDs as numbers (for Telegram API)
  const getSelectedMessageIdsAsNumbers = React.useCallback((): number[] => {
    return Array.from(effectiveSelectedMessages)
      .map((id) => Number(id))
      .filter((id) => !isNaN(id));
  }, [effectiveSelectedMessages]);

  // Handler for creating load from selected messages
  const handleCreateLoadFromMessages = React.useCallback(() => {
    if (onCreateLoadFromMessages) {
      const messageIds = getSelectedMessageIdsAsNumbers();
      if (messageIds.length > 0) {
        onCreateLoadFromMessages(messageIds);
      }
    }
  }, [onCreateLoadFromMessages, getSelectedMessageIdsAsNumbers]);

  // Notify parent when internal selection changes
  React.useEffect(() => {
    if (isTelegramMode && onSelectionChange && !onToggleSelection) {
      // Only notify if we're using internal state
      if (internalIsSelectionMode) {
        const messageIds = Array.from(internalSelectedMessages)
          .map((id) => Number(id))
          .filter((id) => !isNaN(id));
        onSelectionChange({
          isSelectionMode: true,
          selectedCount: messageIds.length,
          selectedMessageIds: messageIds,
          onExitSelectionMode: handleExitSelectionMode,
          onForwardMessages: onForwardMessages,
          onDeleteSelectedMessages: onDeleteSelectedMessages,
          onCreateLoadFromMessages: handleCreateLoadFromMessages,
        });
      } else {
        onSelectionChange(null);
      }
    }
  }, [
    isTelegramMode,
    internalSelectedMessages,
    internalIsSelectionMode,
    onSelectionChange,
    onToggleSelection,
    handleExitSelectionMode,
    onForwardMessages,
    onDeleteSelectedMessages,
    handleCreateLoadFromMessages,
  ]);

  // Telegram hooks
  const activeSession = useActiveTelegramSession();
  const editMessageFn = useEditMessage();
  const deleteMessagesFn = useDeleteMessages();
  const getDialogById = useGetDialogById();

  // Email-specific state
  const { emailMessages, isLoadingEmailMessages, reloadEmailMessages, setMessageSecurity } =
    useEmailThreadMessages({
      threadId,
      grantUuid,
    });

  // Get messages based on mode. Opening the chat is what loads it: the query
  // runs on the dialog id, so there is no "load on mount" effect to keep in
  // step with it any more.
  const {
    messages: telegramMessages,
    hasMore: telegramHasMore,
    isLoading: telegramIsLoading,
    isLoadingOlder,
    loadError: messagesLoadError,
    loadOlder,
    retry: retryLoadMessages,
  } = useTelegramChatMessages(dialogId);

  // Unified state based on mode
  const isLoadingMessages = isEmailMode ? isLoadingEmailMessages : telegramIsLoading;
  const hasMoreMessages = isEmailMode ? false : telegramHasMore; // Email doesn't support pagination yet

  // Search state (searchQuery comes from props)
  const [searchResults, setSearchResults] = React.useState<SearchInChatResult[]>([]);
  const [isSearching, setIsSearching] = React.useState(false);

  // Transform messages to generic format
  // When searching, show search results instead of regular messages
  const messages = React.useMemo((): GenericMessage[] => {
    // If searching, transform search results to messages
    if (searchQuery.trim() && searchResults.length > 0) {
      return searchResults.map((result) => ({
        id: result.message_id,
        text: result.message_text,
        isOutgoing: result.is_outgoing,
        date: result.date,
        senderName: result.is_outgoing
          ? "You"
          : result.sender_first_name || result.sender_username || "Unknown",
        senderFirstName: result.sender_first_name || undefined,
        senderUsername: result.sender_username || undefined,
        hasMedia: result.message_type !== "text",
        mediaType: result.message_type !== "text" ? String(result.message_type) : undefined,
      }));
    }

    if (isEmailMode) {
      return emailMessages;
    }

    if (!telegramMessages) return [];

    /* `MessageInfo` ships only `reply_to_message_id` — the parent is never
       inlined and there is no fetch-one-message endpoint — so the quote is
       resolved against the page already loaded. A parent older than the loaded
       history stays unresolved and the bubble says so rather than hiding that
       the message is a reply at all. */
    const byId = new Map(telegramMessages.map((msg) => [msg.message_id, msg]));

    return telegramMessages.map((msg) => ({
      id: msg.message_id,
      text: msg.text,
      isOutgoing: msg.is_outgoing,
      date: msg.date,
      senderName: msg.is_outgoing
        ? "You"
        : msg.sender_first_name
          ? `${msg.sender_first_name}${msg.sender_last_name ? " " + msg.sender_last_name : ""}`
          : msg.sender_username || "Unknown",
      senderFirstName: msg.sender_first_name || undefined,
      senderLastName: msg.sender_last_name || undefined,
      senderUsername: msg.sender_username || undefined,
      hasMedia: msg.has_media,
      mediaType: msg.media_type ?? undefined,
      replyTo: msg.reply_to_message_id
        ? (() => {
            const parent = byId.get(msg.reply_to_message_id);
            return {
              id: msg.reply_to_message_id,
              text: parent?.text ?? undefined,
              senderName: parent
                ? parent.is_outgoing
                  ? "You"
                  : parent.sender_first_name
                    ? `${parent.sender_first_name}${parent.sender_last_name ? " " + parent.sender_last_name : ""}`
                    : parent.sender_username || "Unknown"
                : undefined,
              /* Media-only parents have no text; the row labels them by kind. */
              mediaType: parent?.has_media ? (parent.media_type ?? "document") : undefined,
              /* False when the parent scrolled out of the loaded page. */
              resolved: Boolean(parent),
            };
          })()
        : undefined,
    }));
  }, [isEmailMode, emailMessages, telegramMessages, searchQuery, searchResults]);

  // Opening a conversation clears its unread badge. The messages themselves
  // are the query's business — this effect only sends the read receipt.
  React.useEffect(() => {
    if (!dialogId || !activeSession) return;

    const dialog = getDialogById(dialogId);
    if (dialog && (dialog.unread_count ?? 0) > 0) {
      markTelegramMessagesAsRead({
        session_uuid: activeSession.uuid,
        chat_id: String(dialogId),
      });
    }
  }, [dialogId, activeSession, getDialogById]);

  /* Clicking a reply quote scrolls to the message it quotes. Only offered for
     a parent that actually resolved, so this always has a node to find. */
  const handleJumpToMessage = React.useCallback((messageId: string | number) => {
    document
      .getElementById(`message-${messageId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  // Reply target — lifted because the message list's Reply action sets it and
  // the composer reads/clears it.
  const [replyingTo, setReplyingTo] = React.useState<GenericMessage | null>(null);

  // Edit target — same shape as the reply target: the row's context menu picks
  // the message and the composer edits it in place of the send flow
  // (Figma 2882:69834). Editing is never inline in the bubble.
  const [editingMessage, setEditingMessage] = React.useState<GenericMessage | null>(null);

  // Delete target — deleting is confirmed here rather than in the row, so the
  // dialog survives the row unmounting (App chat does the same).
  const [pendingDelete, setPendingDelete] = React.useState<GenericMessage | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  // Switching conversations must not carry a half-typed edit or an unanswered
  // delete prompt into the next one.
  React.useEffect(() => {
    setEditingMessage(null);
    setPendingDelete(null);
  }, [dialogId, threadId]);

  const handleSubmitEdit = React.useCallback(
    async (newText: string) => {
      const target = editingMessage;
      if (!target) return;

      if (onEditMessage) {
        await onEditMessage(target.id, newText);
      } else {
        // Telegram default: the store persists the edit and patches the cached
        // row, so the bubble shows the new text right away.
        if (!activeSession || !dialogId) return;
        await editMessageFn(activeSession.uuid, dialogId, Number(target.id), newText, {
          // The composer hands over Telegram-flavoured HTML, same as sending.
          parse_mode: "html",
        });
      }

      setEditingMessage(null);
    },
    [editingMessage, onEditMessage, activeSession, dialogId, editMessageFn],
  );

  const handleConfirmDelete = React.useCallback(async () => {
    const target = pendingDelete;
    if (!target) return;

    setIsDeleting(true);
    try {
      if (onDeleteMessage) {
        await onDeleteMessage(target.id);
      } else {
        // Telegram default: revoke, so the message goes for everyone in the
        // chat — the store drops the row from the cache on success.
        if (!activeSession || !dialogId) return;
        await deleteMessagesFn(activeSession.uuid, dialogId, [Number(target.id)], true);
      }

      // A message being edited cannot outlive its own deletion.
      setEditingMessage((current) => (current?.id === target.id ? null : current));
      setPendingDelete(null);
      notifyChat(<>Message deleted</>, "success");
    } catch (error) {
      // Reported by the interceptor / store; the confirm stays open for a retry (F051).
      showApiErrorToast(error, "Could not delete the message.");
    } finally {
      setIsDeleting(false);
    }
  }, [pendingDelete, onDeleteMessage, activeSession, dialogId, deleteMessagesFn]);

  // Download state
  const [mediaUrls, setMediaUrls] = React.useState<Map<number, string>>(new Map()); // Store media URLs by message_id for Telegram

  // PDF Preview state
  const [pdfPreviewUrl, setPdfPreviewUrl] = React.useState<string | null>(null);
  const [pdfPreviewOpen, setPdfPreviewOpen] = React.useState(false);

  // Scroll state
  const [showScrollButton, setShowScrollButton] = React.useState(false);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);
  const messagesContainerRef = React.useRef<HTMLDivElement>(null);
  const previousMessageCountRef = React.useRef<number>(0);
  const previousNewestMessageIdRef = React.useRef<string | number | null>(null);

  // Scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Check if user is at the bottom
  const checkIfAtBottom = () => {
    const container = messagesContainerRef.current;
    if (!container) return true;

    const threshold = 100;
    const isAtBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight < threshold;
    return isAtBottom;
  };

  // Handle scroll
  const handleScroll = () => {
    const isAtBottom = checkIfAtBottom();
    setShowScrollButton(!isAtBottom);
  };

  // Handle scroll to bottom button
  const handleScrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    setShowScrollButton(false);
  };

  // Auto-scroll when new messages arrive
  React.useEffect(() => {
    if (messages.length > 0) {
      const currentNewestMessageId = messages[messages.length - 1]?.id ?? null;
      const previousCount = previousMessageCountRef.current;
      const previousNewestId = previousNewestMessageIdRef.current;

      const shouldScroll =
        previousCount === 0 ||
        (currentNewestMessageId !== previousNewestId && messages.length >= previousCount);

      if (shouldScroll) {
        setTimeout(() => {
          scrollToBottom();
          setShowScrollButton(false);
        }, 100);
      }

      previousMessageCountRef.current = messages.length;
      previousNewestMessageIdRef.current = currentNewestMessageId;
    } else {
      previousMessageCountRef.current = 0;
      previousNewestMessageIdRef.current = null;
    }
  }, [messages]);

  // Search effect - debounced search when searchQuery changes
  React.useEffect(() => {
    // Clear results when search is empty
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    if (!activeSession || !dialogId) return;

    // Debounce search
    const timeoutId = setTimeout(async () => {
      setIsSearching(true);
      try {
        const response = await telegramMessagingSearchInChat(
          {
            chat_id: dialogId,
            query: searchQuery.trim(),
            limit: 50,
          },
          { session_uuid: activeSession.uuid },
        );

        if (response.success) {
          setSearchResults(response.results ?? []);
        }
      } catch (error) {
        // Reported by the interceptor; without this the failure reads as "no results" (F051).
        showApiErrorToast(error, "Could not search messages.");
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [searchQuery, activeSession, dialogId]);

  // Clear search when dialog changes
  React.useEffect(() => {
    setSearchResults([]);
  }, [dialogId]);

  // Handle downloading Telegram media
  const handleDownloadMedia = async (messageId: number, openInNewTab = false) => {
    if (!activeSession || !dialogId) {
      notifyChat(<>Unable to download: No active session or chat</>, "error");
      return undefined;
    }

    try {
      // Check if we already have the URL cached
      const cachedUrl = mediaUrls.get(messageId);
      if (cachedUrl) {
        if (openInNewTab) {
          // Check if it's a PDF - open in sheet instead of new tab
          const isPdf = cachedUrl.toLowerCase().includes(".pdf");
          if (isPdf) {
            setPdfPreviewUrl(cachedUrl);
            setPdfPreviewOpen(true);
          } else {
            window.open(cachedUrl, "_blank");
          }
        }
        return cachedUrl;
      }

      // Show downloading toast only if opening in new tab
      if (openInNewTab) {
        notifyChat(<>Getting file...</>, "info");
      }

      const response = await telegramMessagingDownloadFile(
        {
          chat_id: dialogId,
          message_id: messageId,
        },
        { session_uuid: activeSession.uuid },
      );

      // Store the URL in state
      setMediaUrls((prev) => new Map(prev).set(messageId, response.file_url));

      if (openInNewTab) {
        // Check if it's a PDF - open in sheet instead of new tab
        const isPdf = response.file_url.toLowerCase().includes(".pdf");

        if (isPdf) {
          setPdfPreviewUrl(response.file_url);
          setPdfPreviewOpen(true);

          // Success toast for PDF
          notifyChat(<>Opening PDF preview</>, "success");
        } else {
          window.open(response.file_url, "_blank");

          // Success toast
          notifyChat(<>File opened successfully</>, "success");
        }
      }

      return response.file_url;
    } catch (error) {
      // Reported by the interceptor; only the user-facing side is ours (F051).
      showApiErrorToast(error, "Could not get the file.");
      return undefined;
    }
  };

  // Custom Audio Player Component

  // Component to render Telegram media based on type - only loads URL on click

  // Loading state (for initial load or search)
  if ((isLoadingMessages || isSearching) && messages.length === 0) {
    return (
      loadingComponent || (
        <div className="flex-1 flex items-center justify-center p-8">
          <Spinner className="h-8 w-8" />
        </div>
      )
    );
  }

  // An empty conversation is NOT an early return: the composer lives at the
  // bottom of the tree below, and returning just this text instead of the whole
  // view left a chat with no way to write the first message — which is exactly
  // the case an empty chat is.
  const isEmpty = messages.length === 0 && !isLoadingMessages && !isSearching;
  const emptyMessage = searchQuery.trim() ? "No messages found" : "No messages yet";

  return (
    <div className="flex-1 flex flex-col min-h-0 h-full">
      {/* Search Results Header */}
      {searchQuery.trim() && searchResults.length > 0 && (
        <div className="px-4 py-2 bg-muted/30 border-b shrink-0">
          <p className="text-xs text-muted-foreground">
            Found {searchResults.length} message{searchResults.length !== 1 ? "s" : ""}
          </p>
        </div>
      )}

      {/* Messages Container */}
      <div
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto p-4 space-y-4 relative min-h-0"
        onScroll={handleScroll}
      >
        {isEmpty && isTelegramMode && messagesLoadError ? (
          // A failed load must not read as an empty chat — the query keeps the
          // message; Retry re-runs it. Keys off the history query's error: a
          // failed send in an empty chat is the composer's business.
          <CompactErrorFallback
            message={messagesLoadError}
            onRetry={() => {
              void retryLoadMessages().catch((err: unknown) => {
                showApiErrorToast(err, "Could not load messages.");
              });
            }}
          />
        ) : isEmpty ? (
          (emptyComponent ?? (
            <div className="flex h-full items-center justify-center p-8">
              <p className="text-sm text-muted-foreground">{emptyMessage}</p>
            </div>
          ))
        ) : null}

        {/* Load More Button (hide when searching) */}
        {hasMoreMessages && !searchQuery.trim() && (
          <div className="flex justify-center py-2">
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                try {
                  await loadOlder();
                } catch (error) {
                  // Reported by the interceptor; was an unhandled rejection before.
                  showApiErrorToast(error, "Could not load older messages.");
                }
              }}
              disabled={isLoadingOlder}
            >
              {isLoadingOlder ? "Loading..." : "Load Older Messages"}
            </Button>
          </div>
        )}

        {/* Messages List */}
        {messages.map((message) => (
          <MessagingMessageRow
            key={message.id}
            message={message}
            isEmailMode={isEmailMode}
            isTelegramMode={isTelegramMode}
            isSelectionMode={effectiveIsSelectionMode}
            isSelected={effectiveSelectedMessages.has(String(message.id))}
            allowSelection={allowSelection}
            allowEdit={allowEdit && !isEmailReadOnly}
            allowReply={allowReply && !isEmailReadOnly}
            allowDelete={allowDelete && !isEmailReadOnly}
            showSenderName={showSenderName}
            maxMessageWidth={maxMessageWidth}
            grantUuid={grantUuid}
            mediaUrls={mediaUrls}
            onContextMenuOpenChange={onContextMenuOpenChange}
            onSecurityChange={isEmailMode ? setMessageSecurity : undefined}
            onToggleSelect={handleToggleSelection}
            onEnterSelectionMode={handleEnterSelectionMode}
            onStartEdit={setEditingMessage}
            onReply={setReplyingTo}
            onJumpToMessage={handleJumpToMessage}
            onDelete={setPendingDelete}
            onTelegramDownloadMedia={handleDownloadMedia}
            onDownloadMedia={onDownloadMedia}
            onPreviewPdf={(url) => {
              setPdfPreviewUrl(url);
              setPdfPreviewOpen(true);
            }}
          />
        ))}

        <div ref={messagesEndRef} />

        {/* Scroll to Bottom Button */}
        {showScrollButton && (
          <div className="sticky bottom-4 left-0 right-0 flex justify-center pointer-events-none">
            <Button
              onClick={handleScrollToBottom}
              size="icon"
              className="pointer-events-auto shadow-lg rounded-full h-10 w-10 bg-primary hover:bg-primary/90"
              aria-label="Scroll to bottom"
            >
              <ArrowDown className="h-5 w-5" />
            </Button>
          </div>
        )}
      </div>

      {/* Message Input */}
      {isEmailReadOnly ? null : (
        <MessagingComposer
          dialogId={dialogId}
          threadId={threadId}
          grantUuid={grantUuid}
          emailMessages={emailMessages}
          reloadEmailMessages={reloadEmailMessages}
          replyingTo={replyingTo}
          setReplyingTo={setReplyingTo}
          editingMessage={editingMessage}
          onCancelEdit={() => setEditingMessage(null)}
          onSubmitEdit={handleSubmitEdit}
          scrollToBottom={scrollToBottom}
          allowAttachments={allowAttachments}
          placeholder={placeholder}
        />
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => (!open ? setPendingDelete(null) : undefined)}
        title="Delete this message?"
        description="It will be removed for everyone in this chat."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
      />

      {/* PDF Preview Sheet */}
      <Sheet open={pdfPreviewOpen} onOpenChange={setPdfPreviewOpen}>
        <SheetContent
          side="left"
          className="w-full sm:max-w-2xl lg:max-w-4xl p-0"
          showOverlay={true}
          sheetAccessibleTitle={false}
        >
          <SheetHeader className="p-4 pl-14 border-b">
            <SheetTitle className="flex items-center gap-2">
              <FileIcon className="h-5 w-5 text-red-500" />
              PDF Preview
            </SheetTitle>
          </SheetHeader>
          <div className="h-[calc(100vh-80px)]">
            {pdfPreviewUrl && (
              <iframe src={pdfPreviewUrl} className="w-full h-full border-0" title="PDF Preview" />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
