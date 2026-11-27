"use client";

import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  telegramAttributesCreateAttribute,
  telegramAttributesDeleteAttribute,
  telegramAttributesListAttributes,
} from "@/shared/api/generated/telegram-attributes/telegram-attributes";
import type { TelegramAttributeCreate, TelegramAttributeRead } from "@/shared/api/generated/models";
import { queryClient } from "@/shared/api/query-client";
import { readScopeKeyFromLocation, useScopeKeyOptional } from "@/shared/tenancy";

import { telegramAttributeKeys } from "../model/query-keys";

/**
 * Telegram chat ↔ driver/load links, held by TanStack Query.
 *
 * This used to be a Zustand store that fetched through `queryClient.fetchQuery`
 * and then copied the result into its own state, which `persist` mirrored to
 * localStorage — three copies of one server list, and the disk one outlived
 * logout because only a tenant switch reset the store. The query cache is the
 * single copy now, and `queryClient.clear()` on logout already empties it.
 *
 * **Owners fetch, everyone else reads.** Only
 * {@link useTelegramAttributesQuery} issues a request — `TelegramProvider`
 * once the session is ready, and the notification cards on mount, exactly the
 * two places that called `fetchAttributes()` before. Every other hook here is
 * `enabled: false` and serves whatever those put in the cache, so a live-board
 * row rendering a driver's chat link never triggers a fetch of its own.
 */

/** Stable identity so `data ?? EMPTY` doesn't hand out a new array each render. */
const EMPTY: TelegramAttributeRead[] = [];

/**
 * The fetching hook — exactly one caller. `enabled` mirrors the gate the
 * provider used to apply before calling `fetchAttributes()`.
 */
export function useTelegramAttributesQuery(enabled = true) {
  // `TelegramProvider` calls this from the root layout, above `app/[org]`:
  // `null` there is the off-tenant entry, which is never fetched.
  const scopeKey = useScopeKeyOptional();
  return useQuery({
    queryKey: telegramAttributeKeys.all(scopeKey),
    queryFn: () => telegramAttributesListAttributes(),
    enabled: Boolean(scopeKey) && enabled,
  });
}

/** Read-only view of the same cache entry; never starts a request of its own. */
function useCachedAttributes() {
  const scopeKey = useScopeKeyOptional();
  return useQuery({
    queryKey: telegramAttributeKeys.all(scopeKey),
    queryFn: () => telegramAttributesListAttributes(),
    enabled: false,
  });
}

/** Imperative read for code outside React — the `getState()` replacement. */
export function readTelegramAttributes(): TelegramAttributeRead[] {
  return (
    queryClient.getQueryData<TelegramAttributeRead[]>(
      telegramAttributeKeys.all(readScopeKeyFromLocation()),
    ) ?? EMPTY
  );
}

export function useTelegramAttributesList(): TelegramAttributeRead[] {
  return useCachedAttributes().data ?? EMPTY;
}

function useIsTelegramAttributesLoading(): boolean {
  return useCachedAttributes().isFetching;
}

function useTelegramAttributesError(): string | null {
  const { error } = useCachedAttributes();
  return error ? error.message : null;
}

/** When the cached list was last written — the old `lastFetched`. */
function useTelegramAttributesLastFetched(): Date | null {
  const { dataUpdatedAt } = useCachedAttributes();
  return dataUpdatedAt ? new Date(dataUpdatedAt) : null;
}

export function useCreateTelegramAttribute() {
  const qc = useQueryClient();
  const scopeKey = useScopeKeyOptional();
  return useMutation({
    mutationFn: (data: TelegramAttributeCreate) => telegramAttributesCreateAttribute(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: telegramAttributeKeys.all(scopeKey) }),
  });
}

export function useDeleteTelegramAttribute() {
  const qc = useQueryClient();
  const scopeKey = useScopeKeyOptional();
  return useMutation({
    mutationFn: (uuid: string) => telegramAttributesDeleteAttribute(uuid),
    onSuccess: () => qc.invalidateQueries({ queryKey: telegramAttributeKeys.all(scopeKey) }),
  });
}

/**
 * The whole surface in one call, keeping the shape the store's façade had so
 * its callers did not have to change: list + status + the derived getters.
 */
export function useTelegramAttributes() {
  const attributes = useTelegramAttributesList();
  const isLoading = useIsTelegramAttributesLoading();
  const error = useTelegramAttributesError();
  const lastFetched = useTelegramAttributesLastFetched();

  const { mutateAsync: createAttribute } = useCreateTelegramAttribute();
  const { mutateAsync: deleteAttribute } = useDeleteTelegramAttribute();

  const getAttributesByDriverId = useCallback(
    (driverId: string) => attributes.filter((attr) => attr.driver?.uuid === driverId),
    [attributes],
  );
  const getAttributeByDriverId = useCallback(
    (driverId: string) => attributes.find((attr) => attr.driver?.uuid === driverId) ?? null,
    [attributes],
  );
  const getAttributeByEntityId = useCallback(
    (entityId: string) => attributes.find((attr) => attr.entity_id === entityId) ?? null,
    [attributes],
  );
  const getAttributesBySession = useCallback(
    (sessionUuid: string) => attributes.filter((attr) => attr.session.uuid === sessionUuid),
    [attributes],
  );

  return {
    attributes,
    isLoading,
    error,
    lastFetched,
    createAttribute,
    deleteAttribute,
    getAttributesByDriverId,
    getAttributeByDriverId,
    getAttributeByEntityId,
    getAttributesBySession,
  };
}

/** ALL chats linked to a driver — one driver can have several. */
export function useGetAttributesByDriverId() {
  const attributes = useTelegramAttributesList();
  return useCallback(
    (driverId: string) => attributes.filter((attr) => attr.driver?.uuid === driverId),
    [attributes],
  );
}
