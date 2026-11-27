"use client";

import { useQuery } from "@tanstack/react-query";

import { useOrg } from "@/shared/tenancy";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { telegramBotApi } from "../api/telegram-bot";
import { telegramBotKeys } from "../api/query-keys";

export interface TelegramBotLinkQueryOptions {
  enabled?: boolean;
  /** Poll `/me` (ms) — only while a link waits for the user to tap Start. */
  refetchInterval?: number | false;
}

/**
 * The caller's link to the Rooler bot (`GET /telegram-bot/me`): whether the bot runs here
 * and which Telegram account it is linked to. Every reader shares this one entry. A failed
 * read is UI state, never a toast: a 404 (production, until the bot ships) hides the catalog
 * card, and the panel and the master switch wait for `enabled: true`.
 */
export function useTelegramBotLinkQuery({
  enabled = true,
  refetchInterval = false,
}: TelegramBotLinkQueryOptions = {}) {
  const orgUuid = useOrg().uuid;
  const canRead = useCan(PERMISSIONS.PERSONAL_INTEGRATION_READ);
  return useQuery({
    queryKey: telegramBotKeys.me(orgUuid),
    queryFn: () => telegramBotApi.getBotLink(),
    enabled: enabled && canRead && Boolean(orgUuid),
    refetchInterval,
    // The user is over in Telegram while a link waits: keep asking from the hidden tab, so
    // the dialog has moved on by the time they come back.
    refetchIntervalInBackground: refetchInterval !== false,
  });
}
