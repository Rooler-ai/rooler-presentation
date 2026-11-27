"use client";

import { useMutation } from "@tanstack/react-query";

import { telegramBotApi } from "../api/telegram-bot";

/**
 * Asks for a fresh deep link. No toast: the connect dialog shows the failure in place, with
 * Try again. A new mutation per dialog open, so a link never outlives the dialog it was for.
 */
export function useCreateTelegramBotLinkMutation() {
  return useMutation({
    // Names the event in monitoring — without a key it would be the bare route.
    mutationKey: ["telegram-bot", "link-token"],
    mutationFn: () => telegramBotApi.createLinkToken(),
  });
}
