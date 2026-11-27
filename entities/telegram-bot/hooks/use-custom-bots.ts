"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  telegramBotConnectCustomBot,
  telegramBotDisconnectCustomBot,
  telegramBotListCustomBots,
} from "@/shared/api/generated/telegram-bot/telegram-bot";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";

import { telegramBotCompanyKeys } from "../api/query-keys";
import { botHandle } from "../lib/group-settings";
import { useScopeKey } from "@/shared/tenancy";

/**
 * `GET /telegram-bot/custom-bots` (`personal_integration:read`): the caller's
 * personal bot, the company bot and the agent bots they may use.
 */
export function useCustomBotsQuery({ enabled = true }: { enabled?: boolean } = {}) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.PERSONAL_INTEGRATION_READ);
  return useQuery({
    queryKey: telegramBotCompanyKeys.customBots(scopeKey),
    queryFn: () => telegramBotListCustomBots(),
    enabled: Boolean(scopeKey) && canRead && enabled,
  });
}

/**
 * `POST /telegram-bot/custom-bots` — the backend checks the token with Telegram
 * and points the bot's webhook at Rooler. `kind: "company"` needs `ai_agent:manage`.
 */
export function useConnectCustomBotMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["telegram-bot", "custom-bots", "connect"],
    mutationFn: (body: { token: string; kind: "company" | "personal" }) =>
      telegramBotConnectCustomBot(body),
    onSuccess: async (bot) => {
      showSuccessToast(`${botHandle(bot.username)} is connected.`);
      await queryClient.invalidateQueries({
        queryKey: telegramBotCompanyKeys.customBots(scopeKey),
      });
    },
  });
}

/** `DELETE /telegram-bot/custom-bots/{uuid}` — removes the webhook and forgets the token. */
export function useDisconnectCustomBotMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["telegram-bot", "custom-bots", "disconnect"],
    mutationFn: (botUuid: string) => telegramBotDisconnectCustomBot(botUuid),
    onError: (error) => showApiErrorToast(error, "Couldn't disconnect the bot."),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: telegramBotCompanyKeys.customBots(scopeKey) }),
  });
}
