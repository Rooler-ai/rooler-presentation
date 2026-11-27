"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { cn } from "@/shared/lib/cn";
import { isCanceledError, logger } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import { Avatar, AvatarFallback } from "@/shared/ui/components/avatar";
import { Input } from "@/shared/ui/components/input";
import { Search, Users, User, Hash, X } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import { useTelegramDialogsList, useIsTelegramDialogsLoading } from "../hooks/use-telegram-dialogs";
import { useActiveTelegramSession } from "../hooks/use-telegram-auth";
import { telegramMessagingSearchDialogs } from "@/shared/api/generated/telegram-messaging/telegram-messaging";
import type { EnrichedDialogResult as TelegramDialog } from "@/shared/api/generated/models";

interface TelegramDialogListProps {
  selectedDialogId?: number | null;
  onSelectDialog: (dialog: TelegramDialog) => void;
  showSearch?: boolean;
}

/**
 * Telegram Dialog List Component
 *
 * Displays a list of Telegram conversations (users, groups, channels).
 * Shows appropriate fields based on dialog type:
 * - User: first_name, last_name, username, id
 * - Group/Channel: title, id
 *
 * Loads dialogs from the Telegram dialogs store automatically.
 *
 * @example
 * ```tsx
 * <TelegramDialogList
 *   selectedDialogId={activeDialogId}
 *   onSelectDialog={(dialog) => console.log('Selected:', dialog)}
 *   showSearch={true}
 * />
 * ```
 */
export default function TelegramDialogList({
  selectedDialogId,
  onSelectDialog,
  showSearch = true,
}: TelegramDialogListProps) {
  const [searchQuery, setSearchQuery] = useState("");

  // Local search state (not shared with other components)
  const [localSearchResults, setLocalSearchResults] = useState<TelegramDialog[]>([]);
  const [isLocalSearchMode, setIsLocalSearchMode] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  // Get cached dialogs from store (not search results)
  const cachedDialogs = useTelegramDialogsList();
  const isLoading = useIsTelegramDialogsLoading();
  const activeSession = useActiveTelegramSession();

  /**
   * Backend search with debounce (using local state)
   * Triggers API search after user stops typing for 500ms
   */
  useEffect(() => {
    // If no query, clear local search and show cached dialogs
    if (!searchQuery.trim()) {
      setLocalSearchResults([]);
      setIsLocalSearchMode(false);
      return;
    }

    if (!activeSession) return;

    // Debounce: wait 500ms after user stops typing
    const timeoutId = setTimeout(async () => {
      setIsSearching(true);
      try {
        const response = await telegramMessagingSearchDialogs(
          {
            query: searchQuery.trim(),
            limit: 100,
            entity_types: ["user", "group", "channel"],
          },
          { session_uuid: activeSession.uuid },
        );
        setLocalSearchResults((response.results ?? []) as TelegramDialog[]);
        setIsLocalSearchMode(true);
      } catch (error) {
        if (isCanceledError(error)) return;
        // A failed search must not keep showing the previous query's results as
        // if they matched — fall back to the cached dialog list (F123).
        setLocalSearchResults([]);
        setIsLocalSearchMode(false);
        // HTTP failures are already reported by the interceptor (no-op here).
        logger.captureException(error, { source: "telegram-dialog-list/search" });
        showApiErrorToast(error, "Could not search Telegram chats.");
      } finally {
        setIsSearching(false);
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [searchQuery, activeSession]);

  /**
   * Clear local search when component unmounts
   */
  useEffect(() => {
    return () => {
      setLocalSearchResults([]);
      setIsLocalSearchMode(false);
    };
  }, []);

  /**
   * Get the dialogs to display (local search results or cached dialogs)
   */
  const dialogs = useMemo(() => {
    return isLocalSearchMode ? localSearchResults : cachedDialogs;
  }, [isLocalSearchMode, localSearchResults, cachedDialogs]);

  /**
   * Get display name for dialog based on type
   */
  const getDialogName = (dialog: TelegramDialog): string => {
    if (dialog.type === "user") {
      // For users: first_name + last_name, fallback to username
      const fullName = [dialog.first_name, dialog.last_name].filter(Boolean).join(" ");

      if (fullName) return fullName;
      if (dialog.username) return `@${dialog.username}`;
      return "Unknown User";
    } else {
      // For groups/channels: use title
      return dialog.title || "Unknown Group";
    }
  };

  /**
   * Get secondary text (username for users, type label for groups/channels)
   */
  const getDialogSecondary = (dialog: TelegramDialog): string | null => {
    if (dialog.type === "user" && dialog.username) {
      return `@${dialog.username}`;
    }

    if (dialog.type === "group") {
      return "Group";
    }

    if (dialog.type === "channel") {
      return "Channel";
    }

    return null;
  };

  /**
   * Get initials for avatar fallback
   */
  const getInitials = (dialog: TelegramDialog): string => {
    if (dialog.type === "user") {
      const first = dialog.first_name?.[0] || "";
      const last = dialog.last_name?.[0] || "";
      if (first || last) return (first + last).toUpperCase();
      if (dialog.username?.[0]) return dialog.username[0].toUpperCase();
    } else {
      const title = dialog.title || "";
      return title.slice(0, 2).toUpperCase();
    }
    return "?";
  };

  /**
   * Get icon for dialog type
   */
  const getDialogIcon = (type: TelegramDialog["type"]) => {
    switch (type) {
      case "user":
      case "bot":
        return <User className="h-3 w-3" />;
      case "group":
        return <Users className="h-3 w-3" />;
      case "channel":
        return <Hash className="h-3 w-3" />;
      default:
        return null;
    }
  };

  /**
   * Filter dialogs - no client-side filtering needed since API handles it
   */
  const filteredDialogs = dialogs;

  /**
   * Handle clearing search
   */
  const handleClearSearch = useCallback(() => {
    setSearchQuery("");
    setLocalSearchResults([]);
    setIsLocalSearchMode(false);
  }, []);

  return (
    <div className="flex flex-col h-full">
      {/* Search Bar */}
      {showSearch && (
        <div className="p-3 border-b border-border shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations..."
              className="pl-9 pr-9 h-9"
            />
            {searchQuery && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                onClick={handleClearSearch}
              >
                <X className="h-3 w-3" />
              </Button>
            )}
          </div>
          {isSearching && <p className="text-xs text-muted-foreground mt-1.5">Searching...</p>}
        </div>
      )}

      {/* Dialog List - Scrollable */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="p-2 space-y-1">
          {isLoading ? (
            // Loading skeletons
            Array.from({ length: 5 }).map((_, i) => (
              <div
                key={`skeleton-${i}`}
                className="flex items-center gap-3 p-3 rounded-lg animate-pulse"
              >
                <div className="h-10 w-10 rounded-full bg-muted" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-32 bg-muted rounded" />
                  <div className="h-3 w-24 bg-muted rounded" />
                </div>
              </div>
            ))
          ) : filteredDialogs.length === 0 ? (
            // Empty state
            <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
              <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-3">
                <Search className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">
                {searchQuery ? "No conversations found" : "No conversations available"}
              </p>
            </div>
          ) : (
            // Dialog items
            filteredDialogs.map((dialog) => {
              const isSelected = selectedDialogId === dialog.id;
              const displayName = getDialogName(dialog);
              const secondaryText = getDialogSecondary(dialog);
              const initials = getInitials(dialog);

              return (
                <button
                  key={dialog.id}
                  onClick={() => onSelectDialog(dialog)}
                  className={cn(
                    "w-full flex items-center gap-3 p-3 rounded-lg transition-colors",
                    "hover:bg-accent text-left relative",
                    isSelected && "bg-accent",
                  )}
                >
                  {/* Avatar */}
                  <div className="relative shrink-0">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                    </Avatar>

                    {/* Type badge */}
                    <div className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full bg-background flex items-center justify-center">
                      <div className="h-3.5 w-3.5 rounded-full bg-muted flex items-center justify-center">
                        {getDialogIcon(dialog.type)}
                      </div>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    {/* Name */}
                    <p className="font-medium text-sm truncate">{displayName}</p>

                    {/* Secondary text */}
                    {secondaryText && (
                      <p className="text-xs text-muted-foreground truncate">{secondaryText}</p>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Footer info - Fixed at bottom */}
      {!isLoading && dialogs.length > 0 && (
        <div className="p-3 border-t border-border shrink-0">
          <p className="text-xs text-muted-foreground text-center">
            {filteredDialogs.length} of {dialogs.length} conversation
            {dialogs.length !== 1 ? "s" : ""}
          </p>
        </div>
      )}
    </div>
  );
}
