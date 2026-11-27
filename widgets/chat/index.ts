/**
 * Chat widget — cross-feature composition (Telegram + Email).
 * Import from `@/widgets/chat` only; avoid deep imports inside the folder.
 * Widgets layer: can import from @/features/* and @/shared/*.
 */
export {
  ChatInterface,
  ChatPanelTabs,
  ChatComponent,
  ChatSidebar,
  ChatSidebarContent,
  ChatSidebarFooter,
  ChatSidebarHeader,
  ChatSidebarProvider,
  ChatSidebarTrigger,
  useChatSidebar,
  useChatSidebarOptional,
} from "./ui";
export { useChatUrlParams } from "./hooks";
export { chatKeys } from "./api";
