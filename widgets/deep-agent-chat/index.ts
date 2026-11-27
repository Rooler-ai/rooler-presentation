/**
 * AI chat widget — public API. Import from `@/widgets/deep-agent-chat` only.
 *
 * One chat, two frames:
 * - `<DeepAgentProvider>` — mount once around the app shell (`widgets/tenant-shell`):
 *   the side panel's state and the single realtime subscription both frames read from.
 * - `<DeepAgentInterface />` — the panel with its floating launcher (Figma 3152:42727):
 *   docked at the right or a floating window, the person's pick (`lib/chat-view.ts`).
 * - `<DeepAgentPage />` — the full page (`/{org}/assistant?company=…&c=<uuid>`), the
 *   chat's fullscreen view.
 */
export { DeepAgentInterface, DeepAgentPage, DeepAgentProvider } from "./ui";
/** The panel's open state — for the shell to keep it exclusive with the messaging panel. */
export { useDeepAgentSidebar } from "./ui/deep-agent-sidebar";
export { AssistantConversation } from "./ui/assistant-conversation";
export { PANEL_COMPOSER_LAYOUT_GROUP } from "./ui/new-chat-hero";
export { isAssistantPagePath } from "./lib/assistant-page-href";
