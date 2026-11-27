"use client";

import * as React from "react";
import { ChatSidebar, ChatSidebarContent, useChatSidebar } from "./chat-sidebar";
import { ChatPanelTabs } from "./chat-panel-tabs";
import { useChatUrlParams } from "../hooks";

interface ChatInterfaceProps {
  className?: string;
}

// Inner component that uses the chat sidebar context
function ChatInterfaceContent({ className }: ChatInterfaceProps) {
  const { searchParams, updateUrlParams } = useChatUrlParams();
  const { open, setOpen } = useChatSidebar();

  // Track previous open state to detect close
  const prevOpenRef = React.useRef(open);

  // Clear chat-related URL params when sidebar closes
  React.useEffect(() => {
    if (prevOpenRef.current && !open) {
      // Sidebar just closed - clean up URL params
      const params = new URLSearchParams(searchParams.toString());
      const hadChatParams =
        params.has("chat_mode") ||
        params.has("chat_id") ||
        params.has("thread_id") ||
        params.has("grant_uuid");

      if (hadChatParams) {
        updateUrlParams(
          {
            chat_mode: null,
            chat_id: null,
            thread_id: null,
            grant_uuid: null,
          },
          "replace",
        );
      }
    }
    prevOpenRef.current = open;
  }, [open, searchParams, updateUrlParams]);

  // Get selected dialog and thread IDs from URL
  const selectedDialogId = React.useMemo(() => {
    const chatId = searchParams.get("chat_id");
    return chatId ? parseInt(chatId, 10) : null;
  }, [searchParams]);

  const selectedThreadId = React.useMemo(() => {
    return searchParams.get("thread_id");
  }, [searchParams]);

  // Auto-open sidebar if URL has chat params
  React.useEffect(() => {
    if ((selectedDialogId || selectedThreadId) && !open) {
      setOpen(true);
    }
  }, [selectedDialogId, selectedThreadId, open, setOpen]);

  return (
    <ChatSidebar collapsible="offcanvas" className={className}>
      {/* bg-surface: the mock's list and chat sit on plain white, not the
          sidebar tone. */}
      <ChatSidebarContent className="bg-surface p-0">
        <ChatPanelTabs className="h-full" />
      </ChatSidebarContent>
    </ChatSidebar>
  );
}

// Export the trigger for use in other places (like header)
export { ChatSidebarTrigger } from "./chat-sidebar";

// Also export the provider for wrapping in layouts
export { ChatSidebarProvider } from "./chat-sidebar";

// Main component - expects to be rendered inside ChatSidebarProvider
export function ChatInterface({ className }: ChatInterfaceProps) {
  return <ChatInterfaceContent className={className} />;
}
