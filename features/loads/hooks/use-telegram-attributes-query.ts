"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { telegramAttributesListAttributes } from "@/shared/api/generated/telegram-attributes/telegram-attributes";

import { loadsKeys } from "../api/query-keys";

/**
 * The caller's Telegram attributes (tracked chats) — the send-from picker of
 * the trip dispatch dialog. Only fetched while the dialog needs it: telegram
 * dispatch requires naming the chat (`attribute_uuid`), the other channels
 * never touch this.
 */
export function useTelegramAttributesQuery(enabled: boolean) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: loadsKeys.telegramAttributes(scopeKey),
    queryFn: () => telegramAttributesListAttributes(),
    enabled: Boolean(enabled && scopeKey),
  });
}
