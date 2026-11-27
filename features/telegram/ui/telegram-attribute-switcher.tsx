/**
 * Telegram Attribute Switcher Component
 *
 * Dropdown component for switching between telegram chats (attributes)
 * associated with specific driver(s). Shows chat name, type, and allows
 * selecting which chat to view/message.
 */

import React from "react";
import { Avatar, AvatarFallback } from "@/shared/ui/components/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Button } from "@/shared/ui/components/button";
import { ChevronDown, User, Users, Megaphone, Plus, Trash2 } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import type { TelegramAttributeRead as TelegramAttribute } from "@/shared/api/generated/models";
import type { EnrichedDialogResult as TelegramDialog } from "@/shared/api/generated/models";
import { capitalize } from "@/shared/lib/format";

interface TelegramAttributeSwitcherProps {
  /** All attributes for the driver(s) */
  attributes: TelegramAttribute[];
  /** Function to get dialog by ID */
  getDialogById: (id: number) => TelegramDialog | null;
  /** Currently selected attribute UUID */
  selectedAttributeUuid?: string | null;
  /** Callback when attribute is selected */
  onSelectAttribute: (attribute: TelegramAttribute) => void;
  /** Callback when user wants to add new chat */
  onAddNewChat?: () => void;
  /** Callback when user wants to delete an attribute */
  onDeleteAttribute?: (attribute: TelegramAttribute) => void;
}

export function TelegramAttributeSwitcher({
  attributes,
  getDialogById,
  selectedAttributeUuid,
  onSelectAttribute,
  onAddNewChat,
  onDeleteAttribute,
}: TelegramAttributeSwitcherProps) {
  // Find selected attribute
  const selectedAttribute =
    attributes.find((attr) => attr.uuid === selectedAttributeUuid) || attributes[0];

  // Find corresponding dialog for selected attribute
  const selectedDialog = selectedAttribute
    ? getDialogById(Number(selectedAttribute.entity_id))
    : null;

  /**
   * Get chat name from dialog or attribute
   */
  const getChatName = (attr: TelegramAttribute, dialog?: TelegramDialog): string => {
    if (dialog) {
      if (dialog.type === "user") {
        const name = `${dialog.first_name || ""} ${dialog.last_name || ""}`.trim();
        return name || dialog.username || "User";
      }
      return dialog.title || "Group Chat";
    }
    return attr.entity_name || "Telegram Chat";
  };

  /**
   * Get initials for avatar
   */
  const getInitials = (attr: TelegramAttribute, dialog?: TelegramDialog): string => {
    if (dialog) {
      if (dialog.type === "user") {
        const first = dialog.first_name?.[0] || "";
        const last = dialog.last_name?.[0] || "";
        if (first || last) return (first + last).toUpperCase();
        return dialog.username?.[0]?.toUpperCase() || "U";
      }
      return dialog.title?.[0]?.toUpperCase() || "G";
    }
    return attr.entity_name?.[0]?.toUpperCase() || "T";
  };

  /**
   * Get icon based on dialog type
   */
  const getDialogIcon = (dialog?: TelegramDialog) => {
    if (!dialog) return <User className="h-3 w-3" />;

    switch (dialog.type) {
      case "user":
        return <User className="h-3 w-3" />;
      case "group":
        return <Users className="h-3 w-3" />;
      case "channel":
        return <Megaphone className="h-3 w-3" />;
      default:
        return <User className="h-3 w-3" />;
    }
  };

  /**
   * Get secondary text (username or type label)
   */
  const getSecondaryText = (attr: TelegramAttribute, dialog?: TelegramDialog): string => {
    if (dialog) {
      if (dialog.type === "user" && dialog.username) {
        return `@${dialog.username}`;
      }
      // Capitalize first letter of type
      return capitalize(dialog.type);
    }
    return attr.workflow_status === "pinned" ? "Pinned" : "Chat";
  };

  // Don't render if no attributes - let empty state handle it
  if (attributes.length === 0) {
    return null;
  }

  // Safety check for selectedAttribute
  if (!selectedAttribute) {
    return null;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-9 px-3 hover:bg-accent min-w-[180px] justify-start gap-2"
        >
          <Avatar className="h-6 w-6 shrink-0">
            <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
              {getInitials(selectedAttribute, selectedDialog ?? undefined)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0 text-left">
            <p className="text-xs font-medium truncate">
              {getChatName(selectedAttribute, selectedDialog ?? undefined)}
            </p>
            <p className="text-[10px] text-muted-foreground truncate">
              {getSecondaryText(selectedAttribute, selectedDialog ?? undefined)}
            </p>
          </div>
          <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-[240px]">
        <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
          Associated Chats ({attributes.length})
        </div>
        <DropdownMenuSeparator />

        {attributes.map((attr) => {
          const dialog = getDialogById(Number(attr.entity_id));
          const isSelected = attr.uuid === selectedAttributeUuid;

          return (
            <DropdownMenuItem
              key={attr.uuid}
              onSelect={(e) => {
                // Prevent closing dropdown when clicking delete
                e.preventDefault();
              }}
              className={cn(
                "flex items-center gap-2 px-2 py-2 cursor-pointer group",
                isSelected && "bg-accent",
              )}
            >
              <div
                className="flex items-center gap-2 flex-1 min-w-0"
                onClick={() => onSelectAttribute(attr)}
              >
                <Avatar className="h-7 w-7 shrink-0">
                  <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                    {getInitials(attr, dialog ?? undefined)}
                  </AvatarFallback>
                </Avatar>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    {getDialogIcon(dialog ?? undefined)}
                    <p className="text-xs font-medium truncate">
                      {getChatName(attr, dialog ?? undefined)}
                    </p>
                  </div>
                  <p className="text-[10px] text-muted-foreground truncate">
                    {getSecondaryText(attr, dialog ?? undefined)}
                  </p>
                </div>

                {isSelected && <div className="h-2 w-2 rounded-full bg-blue-500 shrink-0" />}
              </div>

              {/* Delete button - only shows on hover */}
              {onDeleteAttribute && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteAttribute(attr);
                  }}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              )}
            </DropdownMenuItem>
          );
        })}

        {onAddNewChat && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={onAddNewChat}
              className="flex items-center gap-2 px-2 py-2 cursor-pointer text-primary"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-dashed border-primary/50">
                <Plus className="h-3 w-3" />
              </div>
              <span className="text-xs font-medium">Add New Chat</span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
