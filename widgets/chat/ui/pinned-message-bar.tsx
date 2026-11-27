import { Pin } from "lucide-react";
import type { MessageInfo as TelegramApiMessage } from "@/shared/api/generated/models";

interface PinnedMessageBarProps {
  /** All messages of the active chat; the bar filters for pinned ones */
  messages: TelegramApiMessage[];
  /** Index of the pinned message currently shown (taken mod pinned count) */
  currentIndex: number;
  /** Advance to the next pinned message */
  onIndexChange: (index: number) => void;
}

/**
 * Compact bar above the message list showing the current pinned message.
 * Clicking it scrolls to the message and cycles to the next pinned one.
 */
export function PinnedMessageBar({ messages, currentIndex, onIndexChange }: PinnedMessageBarProps) {
  const pinnedMessages = messages.filter((m) => m.is_pinned);
  if (pinnedMessages.length === 0) return null;

  // Get current pinned message (wrap around if index exceeds length)
  const pinnedMsg = pinnedMessages[currentIndex % pinnedMessages.length];
  if (!pinnedMsg) return null;

  const senderName = pinnedMsg.is_outgoing
    ? "You"
    : pinnedMsg.sender_first_name
      ? `${pinnedMsg.sender_first_name}${pinnedMsg.sender_last_name ? " " + pinnedMsg.sender_last_name : ""}`
      : pinnedMsg.sender_username || "Unknown";

  return (
    <div className="border-b bg-muted/30 px-3 py-1.5">
      <div
        className="flex items-center gap-1.5 px-2 py-1 rounded bg-background/50 hover:bg-background cursor-pointer text-xs"
        onClick={() => {
          // Scroll to message
          const element = document.getElementById(`message-${pinnedMsg.message_id}`);
          if (element) {
            element.scrollIntoView({ behavior: "smooth", block: "center" });
            // Highlight briefly
            element.classList.add("ring-2", "ring-primary");
            setTimeout(() => {
              element.classList.remove("ring-2", "ring-primary");
            }, 2000);
          }

          // Move to next pinned message
          onIndexChange((currentIndex + 1) % pinnedMessages.length);
        }}
      >
        {pinnedMessages.length > 1 && <Pin className="h-3 w-3 text-primary shrink-0" />}
        <span className="text-[11px] font-semibold text-primary">{senderName}:</span>
        <span className="text-[11px] text-muted-foreground truncate flex-1">
          {pinnedMsg.text ||
            (pinnedMsg.has_media ? `[${pinnedMsg.media_type}]` : "[Empty message]")}
        </span>
        {pinnedMessages.length > 1 && (
          <span className="text-[10px] text-muted-foreground shrink-0">
            {(currentIndex % pinnedMessages.length) + 1}/{pinnedMessages.length}
          </span>
        )}
      </div>
    </div>
  );
}
