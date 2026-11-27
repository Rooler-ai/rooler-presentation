/**
 * Attribute Relationships — cross-store helpers.
 *
 * Navigates between:
 *   TelegramAttribute → Driver UUID → live-board entry → Load →
 *     EmailAttribute(s)
 *   EmailAttribute    → Load UUID   → live-board entry → Driver(s) →
 *     TelegramAttribute(s)
 *
 * The live-board side used to be backed by a legacy Zustand layer.
 * After Phase 2.17 / 4.1 it lives in the TanStack cache
 * (`features/live-board/api/query-keys.ts`); this module reads that
 * cache imperatively via `getLiveBoardEntriesFromCache`.
 */

import { useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { getLiveBoardEntriesFromCache, type LiveBoardEntry } from "@/features/live-board";
import { queryClient as singletonQueryClient } from "@/shared/api/query-client";
import { readScopeKeyFromLocation, useScopeKey, type ScopeKey } from "@/shared/tenancy";
import { readEmailAttributes, useEmailAttributesList } from "@/entities/email";
import { readTelegramAttributes, useTelegramAttributesList } from "@/entities/telegram-attribute";
import type { EmailAttribute } from "@/entities/email";
import type { TelegramAttributeRead as TelegramAttribute } from "@/shared/api/generated/models";

/** The live-board cache is keyed on the scope key (`features/live-board/api/query-keys.ts`). */
const useLiveBoardCacheScopeKey = (): ScopeKey => useScopeKey();

/** Outside React: the same key from the live URL and the cached org context. */
const readLiveBoardCacheScopeKey = (): ScopeKey | null => readScopeKeyFromLocation();

// -------------------------------------------------------------------------
// Result shapes (deliberately narrower than the legacy ones — only the
// fields that survived grep were kept; extend when a new consumer appears).
// -------------------------------------------------------------------------

export interface TelegramToEmailRelationship {
  telegramAttribute: TelegramAttribute;
  driverUuid: string | null;
  driverName: string | null;
  entry: LiveBoardEntry | null;
  loadId: string | null;
  loadNumber: string | null;
  emailAttributes: EmailAttribute[];
  hasEmailConnection: boolean;
}

export interface EmailToTelegramRelationship {
  emailAttribute: EmailAttribute;
  loadId: string | null;
  loadNumber: string | null;
  entry: LiveBoardEntry | null;
  primaryDriverUuid: string | null;
  coDriverUuid: string | null;
  primaryDriverTelegramAttributes: TelegramAttribute[];
  coDriverTelegramAttributes: TelegramAttribute[];
  allTelegramAttributes: TelegramAttribute[];
  hasTelegramConnection: boolean;
}

// -------------------------------------------------------------------------
// Pure builders — take already-fetched arrays. Shared between hooks &
// non-hook utilities so the relationship logic lives in exactly one place.
// -------------------------------------------------------------------------

const findEntryByDriver = (entries: LiveBoardEntry[], driverUuid: string): LiveBoardEntry | null =>
  entries.find((e) => e.drivers.some((d) => d.uuid === driverUuid)) ?? null;

const findEntryByLoad = (entries: LiveBoardEntry[], loadUuid: string): LiveBoardEntry | null =>
  entries.find((e) => e.load?.uuid === loadUuid) ?? null;

const primaryDriverUuidOf = (entry: LiveBoardEntry): string | null => {
  const primary = entry.drivers.find((d) => d.is_primary) ?? entry.drivers[0];
  return primary?.uuid ?? null;
};

const coDriverUuidOf = (entry: LiveBoardEntry): string | null => {
  const primary = entry.drivers.find((d) => d.is_primary) ?? entry.drivers[0];
  const co = entry.drivers.find((d) => d.uuid !== primary?.uuid);
  return co?.uuid ?? null;
};

const telegramAttrsForDriver = (
  attrs: TelegramAttribute[],
  driverUuid: string,
): TelegramAttribute[] =>
  attrs.filter((a) => a.driver?.uuid === driverUuid && a.is_associated_with_driver);

const buildTelegramToEmail = (
  telegramAttr: TelegramAttribute,
  entries: LiveBoardEntry[],
  emailAttrs: EmailAttribute[],
): TelegramToEmailRelationship => {
  const driverUuid = telegramAttr.driver?.uuid ?? null;
  const driverName = telegramAttr.driver?.name ?? null;

  if (!driverUuid) {
    return {
      telegramAttribute: telegramAttr,
      driverUuid: null,
      driverName: null,
      entry: null,
      loadId: null,
      loadNumber: null,
      emailAttributes: [],
      hasEmailConnection: false,
    };
  }

  const entry = findEntryByDriver(entries, driverUuid);
  const loadId = entry?.load?.uuid ?? null;
  const loadNumber = entry?.load?.load_number ?? null;

  if (!entry || !loadId) {
    return {
      telegramAttribute: telegramAttr,
      driverUuid,
      driverName,
      entry,
      loadId: null,
      loadNumber: null,
      emailAttributes: [],
      hasEmailConnection: false,
    };
  }

  const related = emailAttrs.filter((a) => a.load?.uuid === loadId);
  return {
    telegramAttribute: telegramAttr,
    driverUuid,
    driverName,
    entry,
    loadId,
    loadNumber,
    emailAttributes: related,
    hasEmailConnection: related.length > 0,
  };
};

const buildEmailToTelegram = (
  emailAttr: EmailAttribute,
  entries: LiveBoardEntry[],
  telegramAttrs: TelegramAttribute[],
): EmailToTelegramRelationship => {
  const loadId = emailAttr.load?.uuid ?? null;
  const loadNumber = emailAttr.load?.load_number ?? null;

  if (!loadId) {
    return {
      emailAttribute: emailAttr,
      loadId: null,
      loadNumber: null,
      entry: null,
      primaryDriverUuid: null,
      coDriverUuid: null,
      primaryDriverTelegramAttributes: [],
      coDriverTelegramAttributes: [],
      allTelegramAttributes: [],
      hasTelegramConnection: false,
    };
  }

  const entry = findEntryByLoad(entries, loadId);
  if (!entry) {
    return {
      emailAttribute: emailAttr,
      loadId,
      loadNumber,
      entry: null,
      primaryDriverUuid: null,
      coDriverUuid: null,
      primaryDriverTelegramAttributes: [],
      coDriverTelegramAttributes: [],
      allTelegramAttributes: [],
      hasTelegramConnection: false,
    };
  }

  const primaryDriverUuid = primaryDriverUuidOf(entry);
  const coDriverUuid = coDriverUuidOf(entry);

  const primaryAttrs = primaryDriverUuid
    ? telegramAttrsForDriver(telegramAttrs, primaryDriverUuid)
    : [];
  const coAttrs = coDriverUuid ? telegramAttrsForDriver(telegramAttrs, coDriverUuid) : [];
  const allAttrs = [
    ...primaryAttrs,
    ...coAttrs.filter((ca) => !primaryAttrs.some((pa) => pa.uuid === ca.uuid)),
  ];

  return {
    emailAttribute: emailAttr,
    loadId,
    loadNumber,
    entry,
    primaryDriverUuid,
    coDriverUuid,
    primaryDriverTelegramAttributes: primaryAttrs,
    coDriverTelegramAttributes: coAttrs,
    allTelegramAttributes: allAttrs,
    hasTelegramConnection: allAttrs.length > 0,
  };
};

// -------------------------------------------------------------------------
// React hooks — prefer these in render; they auto-refresh when the
// underlying stores/cache change.
// -------------------------------------------------------------------------

export function useTelegramToEmail(
  telegramEntityId: string | null,
): TelegramToEmailRelationship | null {
  const telegramAttributes = useTelegramAttributesList();
  const emailAttributes = useEmailAttributesList();
  const cacheScope = useLiveBoardCacheScopeKey();
  const qc = useQueryClient();

  return useMemo(() => {
    if (!telegramEntityId) return null;
    const telegramAttr = telegramAttributes.find((a) => a.entity_id === telegramEntityId);
    if (!telegramAttr) return null;
    const entries = getLiveBoardEntriesFromCache(qc, cacheScope);
    return buildTelegramToEmail(telegramAttr, entries, emailAttributes);
  }, [telegramEntityId, telegramAttributes, emailAttributes, qc, cacheScope]);
}

export function useEmailToTelegram(
  emailAttributeUuid: string | null,
): EmailToTelegramRelationship | null {
  const emailAttributes = useEmailAttributesList();
  const telegramAttributes = useTelegramAttributesList();
  const cacheScope = useLiveBoardCacheScopeKey();
  const qc = useQueryClient();

  return useMemo(() => {
    if (!emailAttributeUuid) return null;
    const emailAttr = emailAttributes.find((a) => a.uuid === emailAttributeUuid);
    if (!emailAttr) return null;
    const entries = getLiveBoardEntriesFromCache(qc, cacheScope);
    return buildEmailToTelegram(emailAttr, entries, telegramAttributes);
  }, [emailAttributeUuid, emailAttributes, telegramAttributes, qc, cacheScope]);
}

export function useTelegramAttrToEmail(
  telegramAttributeUuid: string | null,
): TelegramToEmailRelationship | null {
  const telegramAttributes = useTelegramAttributesList();
  const emailAttributes = useEmailAttributesList();
  const cacheScope = useLiveBoardCacheScopeKey();
  const qc = useQueryClient();

  return useMemo(() => {
    if (!telegramAttributeUuid) return null;
    const telegramAttr = telegramAttributes.find((a) => a.uuid === telegramAttributeUuid);
    if (!telegramAttr) return null;
    const entries = getLiveBoardEntriesFromCache(qc, cacheScope);
    return buildTelegramToEmail(telegramAttr, entries, emailAttributes);
  }, [telegramAttributeUuid, telegramAttributes, emailAttributes, qc, cacheScope]);
}

export function useEmailThreadToTelegram(
  threadId: string | null,
): EmailToTelegramRelationship | null {
  const emailAttributes = useEmailAttributesList();
  const telegramAttributes = useTelegramAttributesList();
  const cacheScope = useLiveBoardCacheScopeKey();
  const qc = useQueryClient();

  return useMemo(() => {
    if (!threadId) return null;
    const emailAttr = emailAttributes.find((a) => a.nylas_thread_id === threadId);
    if (!emailAttr) return null;
    const entries = getLiveBoardEntriesFromCache(qc, cacheScope);
    return buildEmailToTelegram(emailAttr, entries, telegramAttributes);
  }, [threadId, emailAttributes, telegramAttributes, qc, cacheScope]);
}

// -------------------------------------------------------------------------
// Non-hook variants — for event handlers and non-React callbacks. They
// read the singleton `queryClient` cache directly, so
// the result is a snapshot at call time (no subscription).
// -------------------------------------------------------------------------

export function getTelegramToEmailRelationship(
  telegramEntityId: string,
): TelegramToEmailRelationship | null {
  const telegramAttributes = readTelegramAttributes();
  const emailAttributes = readEmailAttributes().attributes;
  const cacheScope = readLiveBoardCacheScopeKey();

  const telegramAttr = telegramAttributes.find((a) => a.entity_id === telegramEntityId);
  if (!telegramAttr) return null;

  const entries = getLiveBoardEntriesFromCache(singletonQueryClient, cacheScope);
  return buildTelegramToEmail(telegramAttr, entries, emailAttributes);
}

export function getEmailToTelegramRelationship(
  emailAttributeUuid: string,
): EmailToTelegramRelationship | null {
  const emailAttributes = readEmailAttributes().attributes;
  const telegramAttributes = readTelegramAttributes();
  const cacheScope = readLiveBoardCacheScopeKey();

  const emailAttr = emailAttributes.find((a) => a.uuid === emailAttributeUuid);
  if (!emailAttr) return null;

  const entries = getLiveBoardEntriesFromCache(singletonQueryClient, cacheScope);
  return buildEmailToTelegram(emailAttr, entries, telegramAttributes);
}
