"use client";

import { httpStatusOf } from "@/shared/lib";

import { botAvailability, type BotAvailability } from "../lib/bot-link";
import { useTelegramBotLinkQuery } from "./use-telegram-bot-link-query";

/** `/me` read as available / off / unknown — see `botAvailability`. */
export function useTelegramBotAvailability(): BotAvailability {
  const { data, error } = useTelegramBotLinkQuery();
  return botAvailability(data, httpStatusOf(error));
}
