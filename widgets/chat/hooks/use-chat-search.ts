import { useEffect, useState } from "react";
import { telegramMessagingSearchInChat } from "@/shared/api/generated/telegram-messaging/telegram-messaging";
import type {
  SearchResult as SearchInChatResult,
  TelegramSessionInfo,
} from "@/shared/api/generated/models";
import { showApiErrorToast } from "@/shared/ui";

interface UseChatSearchParams {
  activeSession: TelegramSessionInfo | null;
  activeChatId: number | null;
}

/**
 * In-chat message search: debounced query against the active Telegram chat.
 * Results clear automatically when the query empties or the active chat changes.
 */
export function useChatSearch({ activeSession, activeChatId }: UseChatSearchParams) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchInChatResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Debounced search when the query changes
  useEffect(() => {
    // Clear results when search is empty
    if (!query.trim()) {
      setResults([]);
      setIsSearching(false);
      return;
    }

    if (!activeSession || !activeChatId) return;

    const timeoutId = setTimeout(async () => {
      setIsSearching(true);
      try {
        const response = await telegramMessagingSearchInChat(
          {
            chat_id: activeChatId,
            query: query.trim(),
            limit: 50,
          },
          { session_uuid: activeSession.uuid },
        );

        if (response.success) {
          setResults(response.results ?? []);
        }
      } catch (error) {
        // Reported by the interceptor; without this the failure reads as "no results" (F051).
        showApiErrorToast(error, "Could not search messages.");
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [query, activeSession, activeChatId]);

  // Clear search when the active chat changes
  useEffect(() => {
    setResults([]);
    setQuery("");
  }, [activeChatId]);

  const clear = () => {
    setQuery("");
    setResults([]);
  };

  return { query, setQuery, results, isSearching, clear };
}
