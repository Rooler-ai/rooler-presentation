"use client";

import { useQuery } from "@tanstack/react-query";

import { telegramMessagingGetEntity } from "@/shared/api/generated/telegram-messaging/telegram-messaging";

import type { EntityInfo } from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";

import { telegramKeys } from "../model/query-keys";

/**
 * Entities resolved during a search, kept by id for the rest of the session.
 *
 * Telegram resolves a *username* against the network, but a bare numeric id
 * only if the account has already seen that peer — so re-asking by id after
 * the user clicks a search result fails for exactly the people this feature
 * exists for. Remember what the username lookup returned instead.
 */
const rememberedById = new Map<number, EntityInfo>();

export function rememberTelegramEntity(entity: EntityInfo): void {
  rememberedById.set(entity.id, entity);
}

export function getRememberedTelegramEntity(id: number | null | undefined): EntityInfo | null {
  if (id === null || id === undefined) return null;
  return rememberedById.get(id) ?? null;
}

/**
 * `search-dialogs` only looks through conversations the account already has,
 * so a username you have never written to comes back empty. This resolves the
 * typed text against Telegram itself — username, numeric id, t.me link or
 * invite link — and gives back the entity so it can be opened as a chat.
 */
const IDENTIFIER = /^(@[\w\d_]{3,}|-?\+?\d{5,}|(https?:\/\/)?t\.me\/\S+|joinchat\/\S+)$/i;

/** Cheap pre-filter, so a plain-language search does not hit the network. */
export function looksLikeTelegramIdentifier(query: string): boolean {
  return IDENTIFIER.test(query.trim());
}

export function useResolveTelegramEntity(sessionUuid: string | undefined, query: string) {
  const scopeKey = useScopeKey();
  const identifier = query.trim();
  const enabled =
    Boolean(scopeKey) && Boolean(sessionUuid) && looksLikeTelegramIdentifier(identifier);

  return useQuery({
    queryKey: telegramKeys.entity(scopeKey, sessionUuid ?? "", identifier),
    queryFn: () =>
      telegramMessagingGetEntity({ identifier }, { session_uuid: sessionUuid as string }),
    enabled,
    // A username maps to the same account for the whole session; and a miss
    // ("no such user") should not be retried on every keystroke.
    staleTime: 5 * 60_000,
    retry: false,
  });
}
