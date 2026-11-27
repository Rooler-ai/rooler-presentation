import { Button } from "@/shared/ui/components/button";
import { X, Mail, Trash2 } from "lucide-react";
import { TelegramAttributeSwitcher, TelegramSessionSwitcher } from "@/features/telegram";
import type {
  TelegramAttributeRead as TelegramAttribute,
  EnrichedDialogResult as TelegramDialog,
  MessageInfo as TelegramApiMessage,
} from "@/shared/api/generated/models";
import { getTelegramToEmailRelationship } from "../hooks/use-attribute-relationships";

interface ChatHeaderProps {
  /** Whether the chat is in multi-select mode */
  isSelectionMode: boolean;
  /** Ids (as strings) of the currently selected messages */
  selectedMessages: Set<string>;
  /** Messages of the active chat, used to find which selections carry media */
  messages: TelegramApiMessage[];
  /** Active attribute, used to look up an email connection for "send to email" */
  selectedAttribute: TelegramAttribute | null;
  /** All attributes for the driver(s), shown in the attribute switcher */
  driverAttributes: TelegramAttribute[];
  selectedAttributeUuid: string | null;
  getDialogById: (id: number) => TelegramDialog | null;
  onExitSelection: () => void;
  onSendSelectionToEmail: (mediaMessageIds: number[]) => void;
  onDeleteSelected: () => void;
  onSelectAttribute: (attribute: TelegramAttribute) => void;
  onAddNewChat: () => void;
  onDeleteAttribute: (attribute: TelegramAttribute) => void;
  onAddNewSession: () => void;
}

/**
 * Top bar of the Telegram chat. In selection mode it shows the selection count
 * plus "send to email" / delete actions; otherwise the attribute (chat) switcher
 * and the session switcher.
 */
export function ChatHeader({
  isSelectionMode,
  selectedMessages,
  messages,
  selectedAttribute,
  driverAttributes,
  selectedAttributeUuid,
  getDialogById,
  onExitSelection,
  onSendSelectionToEmail,
  onDeleteSelected,
  onSelectAttribute,
  onAddNewChat,
  onDeleteAttribute,
  onAddNewSession,
}: ChatHeaderProps) {
  return (
    <div className="flex items-center gap-3 p-4 border-b border-border">
      {isSelectionMode ? (
        (() => {
          // Get selected messages with media (for email attachment)
          const selectedMediaMessageIds = Array.from(selectedMessages)
            .map((id) => messages.find((m) => String(m.message_id) === id))
            .filter((m) => m && m.has_media && m.media_type && m.media_type !== "text")
            .map((m) => m!.message_id);

          // Check if we have email connection for this chat
          const relationship = selectedAttribute
            ? getTelegramToEmailRelationship(selectedAttribute.entity_id)
            : null;
          const hasEmailConnection =
            relationship?.hasEmailConnection && relationship.emailAttributes.length > 0;

          return (
            <>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onExitSelection}>
                <X className="h-4 w-4" />
              </Button>
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-sm">
                  {selectedMessages.size} selected
                  {selectedMediaMessageIds.length > 0 && (
                    <span className="text-muted-foreground font-normal ml-1">
                      ({selectedMediaMessageIds.length} with media)
                    </span>
                  )}
                </h3>
              </div>

              {/* Send to Email Button - Only show if has email connection and media messages */}
              {hasEmailConnection && selectedMediaMessageIds.length > 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-green-600 hover:text-green-600 hover:bg-green-50"
                  onClick={() => onSendSelectionToEmail(selectedMediaMessageIds)}
                  title={`Send ${selectedMediaMessageIds.length} attachment(s) to email`}
                >
                  <Mail className="h-4 w-4" />
                </Button>
              )}

              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive"
                onClick={onDeleteSelected}
                disabled={selectedMessages.size === 0}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          );
        })()
      ) : (
        <>
          {/* Attribute Switcher - Shows telegram chats for driver(s) */}
          <TelegramAttributeSwitcher
            attributes={driverAttributes}
            getDialogById={getDialogById}
            selectedAttributeUuid={selectedAttributeUuid}
            onSelectAttribute={onSelectAttribute}
            onAddNewChat={onAddNewChat}
            onDeleteAttribute={onDeleteAttribute}
          />
          <div className="flex-1" /> {/* Spacer */}
          {/* Session Switcher */}
          <TelegramSessionSwitcher onAddNewSession={onAddNewSession} />
        </>
      )}
    </div>
  );
}
