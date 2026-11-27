"use client";

/**
 * Keeps the right-hand panels exclusive: the moment one of them opens — the AI
 * chat, the messaging panel or the support chat — the others close
 * (`panelsToClose`). Mounted inside both sidebar providers; renders nothing.
 */
import { useEffect, useRef } from "react";
import { closeSupportChat, useSupportChatOpen } from "@/features/support-chat";
import { useChatSidebar } from "@/widgets/chat";
import { useDeepAgentSidebar } from "@/widgets/deep-agent-chat";
import { panelsToClose, type RightPanelsState } from "../lib/exclusive-right-panels";

export function ExclusiveRightPanels() {
  const chat = useChatSidebar();
  const ai = useDeepAgentSidebar();
  const state: RightPanelsState = {
    chat: chat.isMobile ? chat.openMobile : chat.open,
    ai: ai.isMobile ? ai.openMobile : ai.open,
    support: useSupportChatOpen(),
  };
  const previous = useRef(state);

  useEffect(() => {
    const toClose = panelsToClose(previous.current, state);
    previous.current = state;
    if (toClose.includes("chat")) {
      chat.setOpen(false);
      chat.setOpenMobile(false);
    }
    if (toClose.includes("ai")) {
      ai.setOpen(false);
      ai.setOpenMobile(false);
    }
    // Without sending focus back to the Support entry: it belongs to the panel that opened.
    if (toClose.includes("support")) closeSupportChat();
    // Only the open flags decide; the setters are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.chat, state.ai, state.support]);

  return null;
}
