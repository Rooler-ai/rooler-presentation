"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { cn } from "@/shared/lib/cn";
import { Avatar, AvatarFallback } from "@/shared/ui/components/avatar";
import { Spinner } from "@/shared/ui/components/spinner";
import { useTelegramChatParticipants } from "../hooks/use-telegram-messages";
import type { ParticipantInfo as ChatParticipant } from "@/shared/api/generated/models";

export interface TelegramMentionPopoverProps {
  /**
   * The chat ID to load participants for
   */
  chatId: number | null;

  /**
   * Current text being typed after the @ symbol
   */
  query: string;

  /**
   * Whether the popover should be visible
   */
  isVisible: boolean;

  /**
   * Callback when a participant is selected
   */
  onSelect: (participant: ChatParticipant) => void;

  /**
   * Callback when popover should close
   */
  onClose: () => void;

  /**
   * Position of the popover (optional - relative to caret)
   */
  position?: { top: number; left: number };

  /**
   * Maximum number of participants to show
   */
  maxResults?: number;

  /**
   * Additional class names for the popover
   */
  className?: string;
}

/**
 * Popover component for @ mentions in Telegram chats
 * Shows a list of participants that can be mentioned
 */
export function TelegramMentionPopover({
  chatId,
  query,
  isVisible,
  onSelect,
  onClose,
  position,
  maxResults = 10,
  className,
}: TelegramMentionPopoverProps) {
  // Fetched only while the popover is open, and only once per chat — the query
  // cache is what the old `hasLoadedRef` guard was hand-rolling, and it retries
  // on the next open by itself (F123).
  const {
    participants,
    isLoading,
    isError: loadFailed,
  } = useTelegramChatParticipants(chatId, isVisible);

  const [selectedIndex, setSelectedIndex] = useState(0);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Filter participants based on query
  const filteredParticipants = React.useMemo(() => {
    if (!participants || participants.length === 0) return [];

    const queryLower = query.toLowerCase().trim();

    if (!queryLower) {
      return participants.slice(0, maxResults);
    }

    return participants
      .filter((p) => {
        const firstName = (p.first_name || "").toLowerCase();
        const lastName = (p.last_name || "").toLowerCase();
        const username = (p.username || "").toLowerCase();
        const fullName = `${firstName} ${lastName}`.trim();

        return (
          firstName.includes(queryLower) ||
          lastName.includes(queryLower) ||
          username.includes(queryLower) ||
          fullName.includes(queryLower)
        );
      })
      .slice(0, maxResults);
  }, [participants, query, maxResults]);

  // Reset selected index when filtered list changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!isVisible) return;

      switch (event.key) {
        case "ArrowDown":
          event.preventDefault();
          setSelectedIndex((prev) => Math.min(prev + 1, filteredParticipants.length - 1));
          break;
        case "ArrowUp":
          event.preventDefault();
          setSelectedIndex((prev) => Math.max(prev - 1, 0));
          break;
        case "Enter":
          event.preventDefault();
          if (filteredParticipants[selectedIndex]) {
            onSelect(filteredParticipants[selectedIndex]);
          }
          break;
        case "Escape":
          event.preventDefault();
          onClose();
          break;
        case "Tab":
          event.preventDefault();
          if (filteredParticipants[selectedIndex]) {
            onSelect(filteredParticipants[selectedIndex]);
          }
          break;
      }
    },
    [isVisible, filteredParticipants, selectedIndex, onSelect, onClose],
  );

  // Add keyboard listener
  useEffect(() => {
    if (isVisible) {
      document.addEventListener("keydown", handleKeyDown, true);
      return () => {
        document.removeEventListener("keydown", handleKeyDown, true);
      };
    }
    return undefined;
  }, [isVisible, handleKeyDown]);

  // Close popover when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    if (isVisible) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }
    return undefined;
  }, [isVisible, onClose]);

  // Get display name for participant
  const getDisplayName = (participant: ChatParticipant): string => {
    const name = [participant.first_name, participant.last_name].filter(Boolean).join(" ").trim();
    return name || participant.username || "Unknown";
  };

  // Get avatar initials
  const getInitials = (participant: ChatParticipant): string => {
    if (participant.first_name) {
      return participant.first_name[0]?.toUpperCase() || "U";
    }
    if (participant.username) {
      return participant.username[0]?.toUpperCase() || "U";
    }
    return "U";
  };

  if (!isVisible) return null;

  return (
    <div
      ref={popoverRef}
      className={cn(
        "absolute z-50 bg-popover border border-border rounded-lg shadow-lg overflow-hidden",
        "max-h-[300px] min-w-[200px] max-w-[300px]",
        className,
      )}
      style={
        position
          ? {
              bottom: "calc(100% + 8px)",
              left: position.left,
            }
          : {
              bottom: "calc(100% + 8px)",
              left: 0,
            }
      }
    >
      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center p-4">
          <Spinner className="h-5 w-5" />
          <span className="ml-2 text-sm text-muted-foreground">Loading participants...</span>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && filteredParticipants.length === 0 && (
        <div className="p-4 text-sm text-muted-foreground text-center">
          {loadFailed
            ? "Couldn't load participants — close and reopen to retry"
            : query
              ? "No participants found"
              : "No participants available"}
        </div>
      )}

      {/* Participants List */}
      {!isLoading && filteredParticipants.length > 0 && (
        <div className="overflow-y-auto max-h-[280px]">
          {filteredParticipants.map((participant, index) => (
            <div
              key={participant.id}
              className={cn(
                "flex items-center gap-3 px-3 py-2 cursor-pointer transition-colors",
                index === selectedIndex ? "bg-accent" : "hover:bg-muted/50",
              )}
              onClick={() => onSelect(participant)}
              onMouseEnter={() => setSelectedIndex(index)}
            >
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarFallback className="text-xs bg-primary/10 text-primary font-semibold">
                  {getInitials(participant)}
                </AvatarFallback>
              </Avatar>

              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{getDisplayName(participant)}</div>
                {participant.username && (
                  <div className="text-xs text-muted-foreground truncate">
                    @{participant.username}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Hook to manage mention state in a text editor
 */
export function useMentionState(chatId: number | null) {
  const [isActive, setIsActive] = useState(false);
  const [query, setQuery] = useState("");
  const [mentionStartIndex, setMentionStartIndex] = useState<number | null>(null);

  /**
   * Check if we should activate mention mode based on current text and cursor position
   * Call this on every text change
   */
  const checkForMention = useCallback((text: string, cursorPosition: number) => {
    // Find the last @ before cursor
    const textBeforeCursor = text.slice(0, cursorPosition);
    const lastAtIndex = textBeforeCursor.lastIndexOf("@");

    if (lastAtIndex === -1) {
      setIsActive(false);
      setQuery("");
      setMentionStartIndex(null);
      return;
    }

    // Check if @ is at start or preceded by whitespace
    const charBeforeAt = lastAtIndex > 0 ? textBeforeCursor[lastAtIndex - 1] : "";
    const isValidStart =
      lastAtIndex === 0 || (charBeforeAt !== undefined && /\s/.test(charBeforeAt));

    if (!isValidStart) {
      setIsActive(false);
      setQuery("");
      setMentionStartIndex(null);
      return;
    }

    // Check if there's a space after @
    const textAfterAt = textBeforeCursor.slice(lastAtIndex + 1);
    if (textAfterAt.includes(" ")) {
      setIsActive(false);
      setQuery("");
      setMentionStartIndex(null);
      return;
    }

    // Activate mention mode
    setIsActive(true);
    setQuery(textAfterAt);
    setMentionStartIndex(lastAtIndex);
  }, []);

  /**
   * Close the mention popover
   */
  const closeMention = useCallback(() => {
    setIsActive(false);
    setQuery("");
    setMentionStartIndex(null);
  }, []);

  /**
   * Get the text to insert when a participant is selected
   * Returns a display-friendly @mention for the editor
   * The actual HTML conversion happens in getMentionHtml for API calls
   */
  const getMentionText = useCallback((participant: ChatParticipant): string => {
    if (participant.username) {
      // Standard @username mention - works as-is in Telegram
      return `@${participant.username} `;
    }
    // For users without username, show @FirstName in editor
    // The conversion to HTML inline mention happens when sending
    const displayName = participant.first_name || "User";
    return `@${displayName} `;
  }, []);

  /**
   * Get the HTML inline mention format for users without username
   * This should be used when constructing the final message to send via API
   * Only needed for users without a username
   */
  const getMentionHtml = useCallback((participant: ChatParticipant): string => {
    if (participant.username) {
      // Standard @username - no HTML needed, Telegram handles it
      return `@${participant.username}`;
    }
    // HTML inline mention for users without username
    const displayName =
      [participant.first_name, participant.last_name].filter(Boolean).join(" ").trim() || "User";

    // Escape HTML special characters
    const escapedName = displayName
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

    // Add inline styles to ensure visibility - Telegram strips most attributes but keeps href
    return `<a href="tg://user?id=${participant.id}">@${escapedName}</a>`;
  }, []);

  /**
   * Check if a participant requires HTML mention (no username)
   */
  const requiresHtmlMention = useCallback((participant: ChatParticipant): boolean => {
    return !participant.username;
  }, []);

  // Track pending mentions that need HTML conversion when sending
  const [pendingMentions, setPendingMentions] = useState<
    Array<{
      displayText: string; // What's shown in editor: @Name
      participant: ChatParticipant;
    }>
  >([]);

  /**
   * Add a mention to the pending list (call this when user selects a participant)
   */
  const addPendingMention = useCallback((participant: ChatParticipant) => {
    if (!participant.username) {
      const displayText = `@${participant.first_name || "User"}`;
      setPendingMentions((prev) => [...prev, { displayText, participant }]);
    }
  }, []);

  /**
   * Clear all pending mentions (call this after sending a message)
   */
  const clearPendingMentions = useCallback(() => {
    setPendingMentions([]);
  }, []);

  /**
   * Convert message text to HTML, replacing display mentions with HTML inline mentions
   * Call this before sending the message via API
   */
  const convertMentionsToHtml = useCallback(
    (text: string): string => {
      let result = text;

      for (const mention of pendingMentions) {
        const htmlMention = getMentionHtml(mention.participant);
        // Replace the display text with HTML mention
        // Use word boundary to avoid partial matches
        result = result.replace(
          new RegExp(`${mention.displayText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=\\s|$)`, "g"),
          htmlMention,
        );
      }

      return result;
    },
    [pendingMentions, getMentionHtml],
  );

  /**
   * Check if the message contains any pending mentions that need HTML conversion
   */
  const hasPendingMentions = useCallback((): boolean => {
    return pendingMentions.length > 0;
  }, [pendingMentions]);

  return {
    isActive,
    query,
    mentionStartIndex,
    checkForMention,
    closeMention,
    getMentionText,
    getMentionHtml,
    requiresHtmlMention,
    // Mention tracking for HTML conversion
    pendingMentions,
    addPendingMention,
    clearPendingMentions,
    convertMentionsToHtml,
    hasPendingMentions,
    chatId,
  };
}
