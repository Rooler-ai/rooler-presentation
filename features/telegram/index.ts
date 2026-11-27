/**
 * Telegram feature — public API.
 * Import from `@/features/telegram` only; avoid deep imports inside the feature folder.
 */
export { useTelegramRealtime } from "./realtime/use-telegram-realtime";
export { markTelegramMessagesAsRead } from "./lib/mark-as-read";
export {
  deleteTelegramDialog,
  TELEGRAM_DIALOG_DELETE_ENABLED,
  type DeleteTelegramDialogArgs,
} from "./lib/delete-dialog";
export { telegramKeys } from "./model";
// The fetching read — only for a screen that decides "is Telegram connected".
export { useTelegramSessionsQuery } from "./hooks/use-telegram-sessions";
export {
  useTelegramSessions,
  useActiveTelegramSession,
  useIsTelegramConnected,
  useTelegramAuthStage,
  useIsTelegramLoading,
  useTelegramError,
  useTelegramTermsAccepted,
  useTelegramPhoneNumber,
  useTelegramAuthActions,
  useTelegramActiveDialogs,
  useTelegramDialogsList,
  useIsTelegramDialogsLoading,
  useTelegramDialogsTotalCount,
  useTelegramDialogsUnreadCount,
  useGetDialogById,
  refreshTelegramDialogs,
  useResolveTelegramEntity,
  looksLikeTelegramIdentifier,
  rememberTelegramEntity,
  getRememberedTelegramEntity,
  useTelegramChatMessages,
  useTelegramChatParticipants,
  useSendMessage,
  useDeleteMessages,
  useEditMessage,
  usePinMessage,
  useUnpinMessage,
  type TelegramChatMessages,
  type TelegramChatParticipants,
} from "./hooks";
export {
  TelegramProvider,
  TelegramConnect,
  TelegramTerms,
  TelegramPhoneInput,
  TelegramOTP,
  Telegram2FA,
  TelegramSorry,
  TelegramSessionSelector,
  TelegramNoChats,
  TelegramLoadingChats,
  TelegramDialogList,
  TelegramSessionSwitcher,
  TelegramConnectFlow,
  TelegramAttributeSwitcher,
  TelegramUnreadIndicator,
  TelegramEmailBridge,
  TelegramMentionPopover,
  useMentionState,
  CreateLoadTelegramDialog,
} from "./ui";
/**
 * Chat shell UI moved to `@/widgets/chat`.
 * Import ChatInterface, ChatPanelTabs, ChatSidebarProvider, etc. from `@/widgets/chat`.
 */
