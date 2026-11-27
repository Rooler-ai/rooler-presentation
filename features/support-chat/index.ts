/**
 * Support chat — the app's own messenger over PostHog Support
 * (`posthog.conversations`): home (conversations, reply time, articles) and a
 * thread per ticket. See README.md.
 */
export { SupportChatPanel } from "./ui/support-chat-panel";
export { closeSupportChat, openSupportChat, useSupportChatOpen } from "./model/support-chat-store";
export { useSupportUnreadCount } from "./hooks/use-support-chat";
export { supportChatKeys } from "./api/query-keys";
