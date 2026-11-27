"use client";

import React, { useCallback, useMemo, useState, useRef, useEffect } from "react";
import { notifyChat } from "../lib/notify";
import { breadcrumb, httpStatusOf, logger } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { MessageComposer } from "./message-composer";
import { MessageItem } from "./message-item";
import { ChatHeader } from "./chat-header";
import { ChatSearchBar } from "./chat-search-bar";
import { PinnedMessageBar } from "./pinned-message-bar";
import { FloatingEmailBridge } from "./floating-email-bridge";
import { useChatSearch } from "../hooks/use-chat-search";
import { useMessageSelection } from "../hooks/use-message-selection";
import { useMediaDownload } from "../hooks/use-media-download";
import { useMessageEditing } from "../hooks/use-message-editing";
import { useMessageActions } from "../hooks/use-message-actions";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";

import { ArrowDown } from "lucide-react";
import {
  TelegramTerms,
  TelegramPhoneInput,
  TelegramOTP,
  Telegram2FA,
  TelegramSorry,
  TelegramSessionSelector,
  TelegramNoChats,
  TelegramLoadingChats,
  TelegramDialogList,
  useIsTelegramConnected,
  useTelegramAuthStage,
  useActiveTelegramSession,
  useIsTelegramLoading,
  useTelegramTermsAccepted,
  useTelegramPhoneNumber,
  useTelegramSessions,
  useTelegramAuthActions,
  refreshTelegramDialogs,
  useGetDialogById,
  useTelegramDialogsTotalCount,
  useTelegramChatMessages,
} from "@/features/telegram";
import { useTelegramAttributes, useGetAttributesByDriverId } from "@/entities/telegram-attribute";

import { markTelegramMessagesAsRead } from "@/features/telegram";
import type {
  EnrichedDialogResult as TelegramDialog,
  TelegramAttributeRead as TelegramAttribute,
  MessageInfo as TelegramApiMessage,
} from "@/shared/api/generated/models";
import type { Message } from "../model/message";

interface ChatComponentProps {
  children: React.ReactNode;
  driverIds?: string; // Comma-separated driver UUIDs (e.g., "uuid1,uuid2" for team drivers)
}

interface ChatComponentInnerProps extends ChatComponentProps {
  /**
   * Mount the chat already in the open state and immediately kick off
   * `handleOpenChat`. Set by the lazy shell on first user click so the popover
   * appears in the same gesture that mounted the heavy component.
   */
  defaultOpen?: boolean;
}

/**
 * Lazy outer shell. Rows in live-board render this for every dispatch; before
 * the user clicks the trigger we keep the cell at near-zero cost (no Zustand
 * subscriptions, no useEffect lifecycles) by NOT mounting `ChatComponentInner`.
 * Mounting happens on the first click; the inner picks up `defaultOpen` so the
 * popover opens in the same gesture.
 */
export default function ChatComponent({ children, driverIds }: ChatComponentProps) {
  const [mounted, setMounted] = React.useState(false);
  if (!mounted) {
    return (
      <div onClick={() => setMounted(true)} style={{ display: "contents" }}>
        {children}
      </div>
    );
  }
  return (
    <ChatComponentInner driverIds={driverIds} defaultOpen>
      {children}
    </ChatComponentInner>
  );
}

function ChatComponentInner({ children, driverIds, defaultOpen = false }: ChatComponentInnerProps) {
  // Zustand store hooks - Auth
  const isConnected = useIsTelegramConnected();
  const authStage = useTelegramAuthStage();
  const activeSession = useActiveTelegramSession();
  const isLoading = useIsTelegramLoading();
  const termsAccepted = useTelegramTermsAccepted();
  const phoneNumber = useTelegramPhoneNumber();
  const sessions = useTelegramSessions();
  const {
    acceptTerms,
    startAuth,
    resendCode,
    verifyCode,
    verify2FA,
    setAuthStage,
    activateSession,
    clearError,
  } = useTelegramAuthActions();

  // Zustand store hooks - Attributes & Dialogs
  const { attributes, createAttribute, deleteAttribute } = useTelegramAttributes();
  const getAttributesByDriver = useGetAttributesByDriverId();
  const getDialogById = useGetDialogById();
  const dialogsTotalCount = useTelegramDialogsTotalCount();

  // Parse driver IDs from props
  const driverUuids = React.useMemo(() => {
    if (!driverIds) return [];
    return driverIds
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);
  }, [driverIds]);

  // Get all attributes for the driver(s)
  const driverAttributes = React.useMemo(() => {
    if (driverUuids.length === 0) return [];

    // Collect attributes from all drivers
    const allAttrs: TelegramAttribute[] = [];
    driverUuids.forEach((driverId) => {
      const attrs = getAttributesByDriver(driverId);
      allAttrs.push(...attrs);
    });

    return allAttrs;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driverUuids, attributes]); // Only depend on attributes array, not the getter function

  // Component state - must be before useEffects that reference it
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [selectedAttributeUuid, setSelectedAttributeUuid] = useState<string | null>(null);
  const [activeChatId, setActiveChatId] = useState<number | null>(null);

  // Demo states for empty/loading views
  const [showEmptyState, setShowEmptyState] = useState(false);
  const [showLoadingState, setShowLoadingState] = useState(false);
  const [showDialogList, setShowDialogList] = useState(false);
  const [selectedDialog, setSelectedDialog] = useState<TelegramDialog | null>(null);

  // Get selected attribute object
  const selectedAttribute = React.useMemo(() => {
    return (
      driverAttributes.find((attr) => attr.uuid === selectedAttributeUuid) ||
      driverAttributes[0] ||
      null
    );
  }, [driverAttributes, selectedAttributeUuid]);

  // Pinned message navigation state
  const [currentPinnedIndex, setCurrentPinnedIndex] = useState(0);

  // The active chat's history. Selecting a chat is what loads it — the query
  // keys off `activeChatId`, so there is no `loadMessages(...)` to remember at
  // each of the places that switch chats.
  const {
    messages: realMessages,
    hasMore: hasMoreMessages,
    isLoading: isLoadingMessages,
    isLoadingOlder,
    // Rendered inline when a load left the list empty (F091).
    loadError: messagesLoadError,
    loadOlder: loadOlderMessages,
    retry: retryLoadMessages,
  } = useTelegramChatMessages(activeChatId);

  // Auto-select first attribute when driver attributes load
  useEffect(() => {
    if (driverAttributes.length > 0 && !selectedAttributeUuid && driverAttributes[0]) {
      setSelectedAttributeUuid(driverAttributes[0].uuid);
    }
    // Intentionally depend on length only — full array identity churns each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driverAttributes.length, selectedAttributeUuid]);

  // NOTE: Messages are NOT auto-loaded on mount. They're only loaded when:
  // 1. User clicks on a specific chat in the dialog list
  // 2. User manually opens a chat
  // This prevents unnecessary API calls when the component mounts

  // Load dialogs once when attributes are loaded and we have an active session
  useEffect(() => {
    if (activeSession && driverAttributes.length > 0 && dialogsTotalCount === 0) {
      refreshTelegramDialogs(activeSession.uuid).catch((err: unknown) => {
        // Reported by the interceptor; only the user-facing side is ours.
        showApiErrorToast(err, "Could not load chats.");
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSession?.uuid, driverAttributes.length]); // Only run when session or attributes length changes

  // Inline message editing (editingMessageId/editingText/isSaving), owned by the hook
  const {
    editingMessageId,
    editingText,
    setEditingText,
    isSaving: isEditingMessage,
    startEdit: handleStartEdit,
    cancelEdit: handleCancelEdit,
    saveEdit: handleSaveEdit,
  } = useMessageEditing({ activeSession, activeChatId });

  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [contextMenuOpen, setContextMenuOpen] = useState(false);
  const [isAcceptingTerms, setIsAcceptingTerms] = useState(false);

  // Lazily-downloaded media URLs cached by message id, owned by the hook
  const { mediaUrls, downloadMedia: handleDownloadMedia } = useMediaDownload({
    activeSession,
    activeChatId,
  });

  // Per-message Telegram actions (delete/pin/unpin), owned by the hook
  const {
    deleteOne: handleDeleteMessage,
    deleteMany: deleteSelectedMessages,
    pin: handlePinMessage,
    unpin: handleUnpinMessage,
  } = useMessageActions({ activeSession, activeChatId });

  // Message multi-select (selectedMessages + isSelectionMode), owned by the hook
  const {
    selectedMessages,
    isSelectionMode,
    toggle: handleToggleMessageSelection,
    enterWith: handleEnterSelectionMode,
    exit: handleExitSelectionMode,
  } = useMessageSelection();
  const [showScrollButton, setShowScrollButton] = useState(false);

  // In-chat search (debounced query + results, owned by the hook)
  const {
    query: searchQuery,
    setQuery: setSearchQuery,
    results: searchResults,
    isSearching,
    clear: clearSearch,
  } = useChatSearch({ activeSession, activeChatId });

  // Email bridge state
  const [showEmailBridge, setShowEmailBridge] = useState(false);
  const [selectedMediaForEmail, setSelectedMediaForEmail] = useState<number[]>([]); // Message IDs with media for email attachment

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const previousMessageCountRef = useRef<number>(0);
  const previousNewestMessageIdRef = useRef<number | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Check if user is at the bottom of messages
  const checkIfAtBottom = () => {
    const container = messagesContainerRef.current;
    if (!container) return true;

    const threshold = 100; // pixels from bottom to consider "at bottom"
    const isAtBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight < threshold;
    return isAtBottom;
  };

  // Handle scroll event
  const handleScroll = () => {
    const isAtBottom = checkIfAtBottom();
    setShowScrollButton(!isAtBottom);
  };

  // Handle clicking scroll to bottom button
  const handleScrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    setShowScrollButton(false);
  };

  // Handle opening chat - check what stage to show
  const handleOpenChat = () => {
    // Prevent opening if still checking initial state
    if (authStage === "checking") {
      return;
    }

    if (!termsAccepted) {
      // Always show terms dialog if not accepted
      setAuthStage("terms");
      setIsOpen(true);
    }
    // Check if we have inactive sessions
    else if (sessions.length > 0 && !isConnected) {
      setAuthStage("select-session");
      setIsOpen(true);
    } else if (!isConnected) {
      // No active session, start auth flow
      setAuthStage("phone");
      setIsOpen(true);
    } else {
      // Has active session - check if driver has attributes
      setAuthStage("ready");
      setIsOpen(true);

      // Determine what to show based on driver attributes
      if (driverAttributes.length === 0) {
        // No attributes = show empty state
        setShowEmptyState(true);
        setShowDialogList(false);
        setShowLoadingState(false);
      } else {
        // Has attributes = show chat
        setShowEmptyState(false);
        setShowDialogList(false);
        setShowLoadingState(false);

        // Auto-select first attribute if none selected
        if (!selectedAttributeUuid && driverAttributes[0]) {
          setSelectedAttributeUuid(driverAttributes[0].uuid);
        }

        // Load messages for the selected (or first) attribute
        const attributeToLoad = selectedAttributeUuid
          ? driverAttributes.find((a) => a.uuid === selectedAttributeUuid)
          : driverAttributes[0];

        if (attributeToLoad && activeSession) {
          const chatId = Number(attributeToLoad.entity_id);
          setActiveChatId(chatId);

          // Mark messages as read via WebSocket only if there are unread messages
          const dialog = getDialogById(chatId);
          if (dialog && (dialog.unread_count ?? 0) > 0) {
            markTelegramMessagesAsRead({
              session_uuid: activeSession.uuid,
              chat_id: String(chatId),
            });
          }
        }
      }
    }
  };

  // When the lazy outer shell mounts us with `defaultOpen`, replay the click
  // gesture once so handleOpenChat sets up the auth/dialog state — keeps the
  // UX identical to clicking a fully-mounted ChatComponent.
  React.useEffect(() => {
    if (defaultOpen) handleOpenChat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle terms acceptance. Recording consent is a PATCH of the user's
  // settings row, so the stage only advances once the server has it — and the
  // dialog says it is saving in the meantime.
  const handleTermsAccept = () => {
    setIsAcceptingTerms(true);
    void acceptTerms()
      .then(() => setAuthStage("phone"))
      .catch((error: unknown) => {
        logger.captureException(error, { source: "chat-component/accept-terms" });
        showApiErrorToast(error, "Could not save your acceptance. Please try again.");
      })
      .finally(() => setIsAcceptingTerms(false));
  };

  // Handle terms cancellation (X, overlay, or Cancel)
  const handleTermsCancel = () => {
    setIsOpen(false);
  };

  // Handle phone number submission
  const handlePhoneSubmit = async (phone: string) => {
    try {
      clearError();
      await startAuth(phone);
      // startAuth sets authStage to 'otp' on success
    } catch (error) {
      // The auth store keeps the message and the phone step renders it;
      // the interceptor reported the HTTP side — trail only.
      breadcrumb("telegram.auth", "start auth failed", { status: httpStatusOf(error) }, "warning");
    }
  };

  // Handle OTP verification
  const handleOTPSubmit = async (code: string) => {
    try {
      clearError();
      await verifyCode(code);
      // verifyCode sets authStage to '2fa' if requires_2fa, or 'ready' if not
    } catch (error) {
      // Store message rendered by the OTP step; interceptor reported — trail only.
      breadcrumb("telegram.auth", "verify OTP failed", { status: httpStatusOf(error) }, "warning");
    }
  };

  // Handle 2FA password submission
  const handle2FASubmit = async (password: string) => {
    try {
      clearError();
      await verify2FA(password);
      // verify2FA sets authStage to 'ready' on success
    } catch (error) {
      // Store message rendered by the 2FA step; interceptor reported — trail only.
      breadcrumb("telegram.auth", "verify 2FA failed", { status: httpStatusOf(error) }, "warning");
    }
  };

  // Handle going back from OTP to phone
  const handleBackToPhone = () => {
    setAuthStage("phone");
  };

  // Handle going back from 2FA to OTP
  const handleBackTo2FA = () => {
    setAuthStage("otp");
  };

  // Handle resending OTP code
  const handleResendCode = async () => {
    try {
      clearError();
      await resendCode();

      // Show custom styled success toast
      notifyChat(<>Verification code has been resent successfully.</>, "success");
    } catch (error) {
      // Store message rendered by the OTP step; interceptor reported — trail only.
      breadcrumb("telegram.auth", "resend code failed", { status: httpStatusOf(error) }, "warning");
    }
  };

  // Handle session selection and activation
  const handleSelectSession = async (session: typeof activeSession) => {
    if (!session) return;

    try {
      clearError();
      await activateSession(session.uuid);
      // After successful activation, go to chat
      setAuthStage("ready");
    } catch (error) {
      // The session picker has no error slot of its own — say it here.
      showApiErrorToast(error, "Could not activate the session.");
    }
  };

  // Handle starting new auth from session selector
  const handleStartNewAuth = () => {
    setAuthStage("phone");
  };

  // Handle closing sorry/decline state
  const _handleCloseSorry = () => {
    setIsOpen(false);
  };

  // Handle deleting an attribute
  const handleDeleteAttribute = async (attribute: TelegramAttribute) => {
    try {
      // Show loading toast
      notifyChat(<>Deleting chat association...</>, "error");

      await deleteAttribute(attribute.uuid);

      // If we deleted the currently selected attribute, clear selection
      if (selectedAttributeUuid === attribute.uuid) {
        setSelectedAttributeUuid(null);
      }

      // Show success toast
      notifyChat(<>Chat association removed successfully</>, "success");

      // If no more attributes, show empty state
      const remainingAttrs = driverAttributes.filter((attr) => attr.uuid !== attribute.uuid);
      if (remainingAttrs.length === 0) {
        setShowEmptyState(true);
      }
    } catch (error) {
      // Reported by the interceptor; only the user-facing side is ours (F051).
      showApiErrorToast(error, "Could not remove the chat association.");
    }
  };

  // Scroll to bottom when chat opens or new messages arrive (but not when loading older messages)
  useEffect(() => {
    if (isOpen && realMessages.length > 0) {
      const currentNewestMessageId = realMessages[realMessages.length - 1]?.message_id ?? null;
      const previousCount = previousMessageCountRef.current;
      const previousNewestId = previousNewestMessageIdRef.current;

      // Scroll to bottom if:
      // 1. First time loading messages (previous count was 0)
      // 2. Chat changed (activeChatId changed, handled by the dependency)
      // 3. Newest message changed (new message arrived at the end, not pagination at top)
      const shouldScroll =
        previousCount === 0 ||
        (currentNewestMessageId !== previousNewestId && realMessages.length >= previousCount);

      if (shouldScroll) {
        // Add a small delay to ensure DOM is updated with messages
        setTimeout(() => {
          scrollToBottom();
          setShowScrollButton(false); // Hide scroll button when we scroll to bottom
          // Focus input when chat opens
          inputRef.current?.focus();
        }, 100);
      }

      // Update refs for next comparison
      previousMessageCountRef.current = realMessages.length;
      previousNewestMessageIdRef.current = currentNewestMessageId;
    } else if (realMessages.length === 0) {
      // Reset refs when messages are cleared
      previousMessageCountRef.current = 0;
      previousNewestMessageIdRef.current = null;
    } else if (!isOpen) {
      // Reset refs when chat closes so next open will scroll to bottom
      previousMessageCountRef.current = 0;
      previousNewestMessageIdRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, activeChatId, realMessages.length]); // Scroll when chat opens, changes, or messages load

  /* Parent lookup for the in-bubble reply quotes. `MessageInfo` ships only
     `reply_to_message_id` and there is no fetch-one-message endpoint, so the
     quote is resolved against the page already in the store — a parent older
     than the loaded history simply stays unresolved, and the quote says so. */
  const messagesById = useMemo(() => {
    const byId = new Map<number, TelegramApiMessage>();
    for (const message of realMessages) byId.set(message.message_id, message);
    return byId;
  }, [realMessages]);

  const handleJumpToMessage = useCallback((messageId: number) => {
    document
      .getElementById(`message-${messageId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  const handleReplyToMessage = (message: TelegramApiMessage) => {
    // Get sender name for reply
    const senderName = message.is_outgoing
      ? "You"
      : message.sender_first_name
        ? `${message.sender_first_name}${message.sender_last_name ? " " + message.sender_last_name : ""}`
        : message.sender_username || "Unknown";

    const replyMessage: Message = {
      id: String(message.message_id),
      text: message.text || undefined,
      isUser: message.is_outgoing,
      senderName,
      timestamp: new Date(message.date),
      type: message.has_media
        ? message.media_type === "photo"
          ? "image"
          : message.media_type === "video"
            ? "video"
            : message.media_type === "audio" || message.media_type === "voice"
              ? "document"
              : "document"
        : "text",
      fileName: message.has_media
        ? message.media_type === "photo"
          ? "Photo"
          : message.media_type === "video"
            ? "Video"
            : message.media_type === "audio" || message.media_type === "voice"
              ? "Voice Message"
              : "Document"
        : undefined,
    };
    setReplyingTo(replyMessage);
    inputRef.current?.focus();
  };

  const handleSendSelectionToEmail = (mediaMessageIds: number[]) => {
    // Store selected media message IDs and open email bridge
    setSelectedMediaForEmail(mediaMessageIds);
    setShowEmailBridge(true);
    // Exit selection mode but keep the IDs stored
    handleExitSelectionMode();
  };

  const handleSelectAttribute = async (attr: TelegramAttribute) => {
    setSelectedAttributeUuid(attr.uuid);

    // Load messages for this chat
    if (activeSession) {
      const chatId = Number(attr.entity_id);
      setActiveChatId(chatId);

      // Mark messages as read via WebSocket only if there are unread messages
      const dialog = getDialogById(chatId);
      if (dialog && (dialog.unread_count ?? 0) > 0) {
        markTelegramMessagesAsRead({
          session_uuid: activeSession.uuid,
          chat_id: String(chatId),
        });
      }
    }

    notifyChat(<>Switched to {attr.entity_name || "chat"}</>, "success");
  };

  const handleAddNewChat = () => {
    setShowEmptyState(false);
    setShowDialogList(true);
    notifyChat(<>Opening dialog list to add chat...</>, "info");
  };

  const handleAddNewSession = () => {
    setAuthStage("phone");
  };

  // Open the dialog list (from the empty state) and ensure dialogs are loaded
  const handleAddChats = async () => {
    setShowEmptyState(false);
    setShowDialogList(true);

    // Load dialogs if not already loaded
    if (activeSession && dialogsTotalCount === 0) {
      try {
        await refreshTelegramDialogs(activeSession.uuid);
      } catch (error) {
        showApiErrorToast(error, "Could not load chats.");
      }
    }

    notifyChat(<>Showing available dialogs to associate</>, "info");
  };

  // Associate the picked dialog with the driver, then open its chat
  const handleSelectDialog = async (dialog: TelegramDialog) => {
    setSelectedDialog(dialog);

    // Create attribute with the selected dialog
    if (!activeSession) {
      notifyChat(<>No active session found</>, "error");
      return;
    }

    if (driverUuids.length === 0) {
      notifyChat(<>No driver selected</>, "error");
      return;
    }

    try {
      // Get dialog name for display
      const dialogName =
        dialog.type === "user"
          ? `${dialog.first_name} ${dialog.last_name || ""}`.trim() || `@${dialog.username}`
          : dialog.title;

      // Show loading toast
      notifyChat(<>Creating association with {dialogName}...</>, "info");

      // Create attribute (associate chat with first driver)
      const newAttribute = await createAttribute({
        entity_id: String(dialog.id),
        session_uuid: activeSession.uuid,
        entity_name: dialogName || "Unknown",
        workflow_status: "associated",
        driver_uuid: driverUuids[0], // Associate with first driver
      });

      // Select the newly created attribute
      setSelectedAttributeUuid(newAttribute.uuid);

      // Load messages for this chat
      const chatId = Number(newAttribute.entity_id);
      setActiveChatId(chatId);

      // Mark messages as read via WebSocket only if there are unread messages
      const dialogData = getDialogById(chatId);
      if (dialogData && (dialogData.unread_count ?? 0) > 0) {
        markTelegramMessagesAsRead({
          session_uuid: activeSession.uuid,
          chat_id: String(chatId),
        });
      }

      // Hide dialog list and show chat
      setShowDialogList(false);
      setShowEmptyState(false);

      // Show success toast
      notifyChat(<>Successfully associated {dialogName} with driver</>, "success");
    } catch (error) {
      showApiErrorToast(error, "Could not associate the chat.");
    }
  };

  const handleDeleteSelectedMessages = async () => {
    const messageIds = Array.from(selectedMessages).map((id) => Number(id));
    const deleted = await deleteSelectedMessages(messageIds);
    if (deleted) {
      handleExitSelectionMode();
    }
  };

  // Handle dynamic height for popover to prevent it from going off-screen
  const handleContentHeight = React.useCallback((el: HTMLDivElement | null) => {
    if (el) {
      const rect = el.getBoundingClientRect();
      const popoverSide = el.getAttribute("data-side");
      const padding = 20; // Padding from viewport edges

      let maxHeight: number;

      if (popoverSide === "top") {
        // Popover opens upward - available height is from top of viewport to bottom of popover
        // But we need space from trigger, so use rect.bottom (where popover ends at bottom)
        maxHeight = rect.bottom - padding;
      } else {
        // Popover opens downward - available height is from top of popover to bottom of viewport
        maxHeight = window.innerHeight - rect.top - padding;
      }

      // Only constrain if the popover would overflow
      if (maxHeight < rect.height && maxHeight > 200) {
        el.style.maxHeight = `${maxHeight}px`;
        el.style.overflow = "hidden"; // Hidden as we have internal scroll areas
      }
    }
  }, []);

  return (
    <>
      <Popover open={isOpen} onOpenChange={setIsOpen} modal={false}>
        <PopoverTrigger asChild>
          <div
            onClick={handleOpenChat}
            className={authStage === "checking" ? "opacity-50 cursor-wait" : ""}
            style={{ pointerEvents: authStage === "checking" ? "none" : "auto" }}
          >
            {children}
          </div>
        </PopoverTrigger>
        <PopoverContent
          ref={handleContentHeight}
          className="w-[600px] h-[600px] p-0 flex flex-col"
          align="end"
          side="top"
          sideOffset={4}
          collisionPadding={16}
          onPointerDownOutside={(e) => {
            // Don't close if context menu is open or being opened
            if (contextMenuOpen) {
              e.preventDefault();
            }
          }}
          onInteractOutside={(e) => {
            // Don't close if context menu is open
            if (contextMenuOpen) {
              e.preventDefault();
            }
          }}
        >
          {/* Render different stages based on authStage */}
          {authStage === "terms" && (
            <TelegramTerms
              isOpen={isOpen}
              onOpenChange={(open) => {
                if (!open) {
                  handleTermsCancel();
                }
              }}
              onAccept={handleTermsAccept}
              onCancel={handleTermsCancel}
              isAccepting={isAcceptingTerms}
            />
          )}

          {authStage === "sorry" && <TelegramSorry onClose={() => setIsOpen(false)} />}

          {authStage === "select-session" && (
            <TelegramSessionSelector
              sessions={sessions}
              onSelectSession={handleSelectSession}
              onStartNewAuth={handleStartNewAuth}
              isLoading={isLoading}
            />
          )}

          {authStage === "phone" && (
            <TelegramPhoneInput onPhoneSubmit={handlePhoneSubmit} isLoading={isLoading} />
          )}

          {authStage === "otp" && (
            <TelegramOTP
              phoneNumber={phoneNumber}
              onOTPSubmit={handleOTPSubmit}
              onBack={handleBackToPhone}
              onResendCode={handleResendCode}
              isLoading={isLoading}
            />
          )}

          {authStage === "2fa" && (
            <Telegram2FA
              phoneNumber={phoneNumber}
              onPasswordSubmit={handle2FASubmit}
              onBack={handleBackTo2FA}
              isLoading={isLoading}
            />
          )}

          {(authStage === "ready" || authStage === "checking") && (
            <>
              {/* Chat Header */}
              <ChatHeader
                isSelectionMode={isSelectionMode}
                selectedMessages={selectedMessages}
                messages={realMessages}
                selectedAttribute={selectedAttribute}
                driverAttributes={driverAttributes}
                selectedAttributeUuid={selectedAttributeUuid}
                getDialogById={getDialogById}
                onExitSelection={handleExitSelectionMode}
                onSendSelectionToEmail={handleSendSelectionToEmail}
                onDeleteSelected={handleDeleteSelectedMessages}
                onSelectAttribute={handleSelectAttribute}
                onAddNewChat={handleAddNewChat}
                onDeleteAttribute={handleDeleteAttribute}
                onAddNewSession={handleAddNewSession}
              />

              {/* Conditional Content - Show empty state, loading state, dialog list, or messages */}
              {showEmptyState ? (
                <TelegramNoChats onAddChats={handleAddChats} />
              ) : showLoadingState ? (
                <TelegramLoadingChats
                  sessionName={
                    activeSession?.first_name
                      ? `${activeSession.first_name}${activeSession.last_name ? " " + activeSession.last_name : ""}'s Account`
                      : activeSession?.username
                        ? `@${activeSession.username}`
                        : "Your Account"
                  }
                  message="Loading conversations..."
                />
              ) : showDialogList ? (
                <div className="flex-1 flex flex-col min-h-0">
                  <TelegramDialogList
                    selectedDialogId={selectedDialog?.id}
                    onSelectDialog={handleSelectDialog}
                    showSearch={true}
                  />
                </div>
              ) : (
                <>
                  {/* Search Bar Row - Only visible in messages view */}
                  <ChatSearchBar
                    query={searchQuery}
                    resultCount={searchResults.length}
                    onQueryChange={setSearchQuery}
                    onClear={clearSearch}
                  />

                  {/* Pinned Messages Section */}
                  <PinnedMessageBar
                    messages={realMessages}
                    currentIndex={currentPinnedIndex}
                    onIndexChange={setCurrentPinnedIndex}
                  />

                  {/* Messages */}
                  {isLoadingMessages && realMessages.length === 0 ? (
                    <TelegramLoadingChats
                      sessionName={
                        activeSession?.first_name
                          ? `${activeSession.first_name}${activeSession.last_name ? " " + activeSession.last_name : ""}'s Account`
                          : activeSession?.username
                            ? `@${activeSession.username}`
                            : "Your Account"
                      }
                      message="Loading messages..."
                    />
                  ) : (
                    <div
                      ref={messagesContainerRef}
                      className="flex-1 overflow-y-auto p-4 space-y-4 relative"
                      id="messages-container"
                      onScroll={handleScroll}
                    >
                      {/* Search Results Header */}
                      {searchQuery.trim() && searchResults.length > 0 && (
                        <div className="pb-2 mb-2 border-b">
                          <p className="text-xs text-muted-foreground">
                            Found {searchResults.length} message
                            {searchResults.length !== 1 ? "s" : ""}
                          </p>
                        </div>
                      )}

                      {/* A failed load must not read as an empty chat (F091); load-only error, not sends */}
                      {messagesLoadError && realMessages.length === 0 && !isLoadingMessages && (
                        <CompactErrorFallback
                          message={messagesLoadError}
                          onRetry={() => {
                            void retryLoadMessages().catch((err: unknown) => {
                              showApiErrorToast(err, "Could not load messages.");
                            });
                          }}
                        />
                      )}

                      {/* Searching indicator */}
                      {isSearching && (
                        <div className="flex justify-center py-4">
                          <Spinner className="h-6 w-6" />
                        </div>
                      )}

                      {/* No search results */}
                      {searchQuery.trim() && !isSearching && searchResults.length === 0 && (
                        <div className="flex justify-center py-4">
                          <p className="text-sm text-muted-foreground">No messages found</p>
                        </div>
                      )}

                      {/* Load More Button (hide when searching) */}
                      {hasMoreMessages && !searchQuery.trim() && (
                        <div className="flex justify-center py-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={async () => {
                              try {
                                await loadOlderMessages();
                              } catch (error) {
                                showApiErrorToast(error, "Could not load older messages.");
                              }
                            }}
                            disabled={isLoadingOlder}
                          >
                            {isLoadingOlder ? "Loading..." : "Load Older Messages"}
                          </Button>
                        </div>
                      )}

                      {/* Messages - show search results or regular messages */}
                      {(searchQuery.trim() && searchResults.length > 0
                        ? searchResults.map((result) => ({
                            message_id: result.message_id,
                            text: result.message_text,
                            is_outgoing: result.is_outgoing,
                            date: result.date,
                            sender_first_name: result.sender_first_name,
                            sender_last_name: null,
                            sender_username: result.sender_username,
                            has_media: result.message_type !== "text",
                            media_type:
                              result.message_type !== "text" ? result.message_type : undefined,
                          }))
                        : realMessages
                      ).map((message) => (
                        <MessageItem
                          key={message.message_id}
                          message={message as TelegramApiMessage}
                          isSelectionMode={isSelectionMode}
                          isSelected={selectedMessages.has(String(message.message_id))}
                          isPinnable={"is_pinned" in message}
                          isEditing={editingMessageId === message.message_id}
                          editingText={editingText}
                          isSaving={isEditingMessage}
                          mediaUrls={mediaUrls}
                          onContextMenuOpenChange={setContextMenuOpen}
                          onToggleSelect={handleToggleMessageSelection}
                          onEnterSelectionMode={handleEnterSelectionMode}
                          onStartEdit={handleStartEdit}
                          onChangeEditText={setEditingText}
                          onCancelEdit={handleCancelEdit}
                          onSaveEdit={handleSaveEdit}
                          onReply={handleReplyToMessage}
                          /* Search-result rows are projected from a different
                             shape and carry no reply pointer — only real
                             messages can quote a parent. */
                          replyToMessage={
                            "reply_to_message_id" in message && message.reply_to_message_id
                              ? (messagesById.get(message.reply_to_message_id) ?? null)
                              : null
                          }
                          onJumpToMessage={handleJumpToMessage}
                          onPin={handlePinMessage}
                          onUnpin={handleUnpinMessage}
                          onDownloadMedia={handleDownloadMedia}
                          onDelete={handleDeleteMessage}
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

                      {/* Floating Email Bridge - Inside message area */}
                      <FloatingEmailBridge
                        selectedAttribute={selectedAttribute}
                        isOpen={showEmailBridge}
                        isSelectionMode={isSelectionMode}
                        attachmentMessageIds={selectedMediaForEmail}
                        sessionUuid={activeSession?.uuid}
                        chatId={activeChatId}
                        onOpen={() => setShowEmailBridge(true)}
                        onClose={() => {
                          setSelectedMediaForEmail([]);
                          setShowEmailBridge(false);
                        }}
                      />
                    </div>
                  )}
                </>
              )}

              {/* Message Input - Only show when not in empty or loading state */}
              {!showEmptyState && !showLoadingState && !showDialogList && (
                <MessageComposer
                  activeSession={activeSession}
                  activeChatId={activeChatId}
                  replyingTo={replyingTo}
                  setReplyingTo={setReplyingTo}
                  scrollToBottom={scrollToBottom}
                />
              )}
            </>
          )}
        </PopoverContent>
      </Popover>
    </>
  );
}
