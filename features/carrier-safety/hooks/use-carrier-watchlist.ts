/**
 * §12 watchlist (`/carrier-watchlist`) and archive status. Reads need
 * `carrier:read`; create / update / delete need `carrier:watch` — gate the
 * controls with `<Can permission={PERMISSIONS.CARRIER_WATCH}>`.
 */

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type {
  CarrierWatchCreate,
  CarrierWatchRead,
  CarrierWatchUpdate,
  CarriersListCarrierWatchesParams,
} from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import { carrierSafetyApi } from "../api/carriers";
import { carrierSafetyKeys } from "../api/query-keys";
import { normalizeDot } from "../lib/dot";
import { carrierQueryGate, FMCSA_QUERY_DEFAULTS, type CarrierQueryOptions } from "./query-defaults";

/** The company's watched carriers — a standard querykit list. */
export function useCarrierWatchlistQuery(
  params: CarriersListCarrierWatchesParams = {},
  { enabled = true }: CarrierQueryOptions = {},
) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: carrierSafetyKeys.list(scopeKey, params),
    queryFn: () => carrierSafetyApi.listWatches(params),
    enabled: enabled && Boolean(scopeKey),
    placeholderData: keepPreviousData,
  });
}

/**
 * This company's watch on one carrier, or `null` when it is not watched — what
 * a Watch button needs to know. `archived_since: null` = "Setting up…".
 */
export function useCarrierWatchQuery(dotNumber: string | null, options: CarrierQueryOptions = {}) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  const params: CarriersListCarrierWatchesParams = {
    filters: JSON.stringify({ dot_number: { $eq: Number(gate.dot) } }),
    limit: 1,
  };
  return useQuery({
    queryKey: carrierSafetyKeys.list(scopeKey, params),
    queryFn: () => carrierSafetyApi.listWatches(params),
    enabled: gate.enabled,
    select: (page): CarrierWatchRead | null =>
      page.items?.find((watch) => String(watch.dot_number) === gate.dot) ?? null,
  });
}

/** §12 archive status — `scope: "off"` means watches are saved but nothing is archived or alerted. */
export function useFmcsaSyncStatusQuery({ enabled = true }: CarrierQueryOptions = {}) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: carrierSafetyKeys.syncStatus(scopeKey),
    queryFn: () => carrierSafetyApi.getSyncStatus(),
    enabled: enabled && Boolean(scopeKey),
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/** A watch changes what the change log and the activity feed know about that carrier. */
function useInvalidateWatch() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return (dotNumber: string | number) => {
    const dot = normalizeDot(dotNumber) ?? "";
    for (const queryKey of [
      carrierSafetyKeys.lists(scopeKey),
      carrierSafetyKeys.changesAll(scopeKey, dot),
      carrierSafetyKeys.activityAll(scopeKey, dot),
    ]) {
      void queryClient.invalidateQueries({ queryKey }).catch(logger.captureException);
    }
  };
}

/** `POST /carrier-watchlist`. `409` already watched · `404` no such DOT · `422` unknown alert kind. */
export function useCreateCarrierWatchMutation() {
  const invalidate = useInvalidateWatch();
  return useMutation({
    mutationKey: ["carrier-safety", "watch", "create"],
    mutationFn: (body: CarrierWatchCreate) => carrierSafetyApi.createWatch(body),
    onError: (error) => showApiErrorToast(error, "Couldn't watch this carrier."),
    onSuccess: (watch) => invalidate(watch.dot_number),
  });
}

export interface UpdateCarrierWatchVariables {
  watchUuid: string;
  dotNumber: string | number;
  body: CarrierWatchUpdate;
}

/** `PATCH /carrier-watchlist/{uuid}` — note and alert kinds. */
export function useUpdateCarrierWatchMutation() {
  const invalidate = useInvalidateWatch();
  return useMutation({
    mutationKey: ["carrier-safety", "watch", "update"],
    mutationFn: ({ watchUuid, body }: UpdateCarrierWatchVariables) =>
      carrierSafetyApi.updateWatch(watchUuid, body),
    onError: (error) => showApiErrorToast(error, "Couldn't update the watch."),
    onSuccess: (_watch, { dotNumber }) => invalidate(dotNumber),
  });
}

export interface DeleteCarrierWatchVariables {
  watchUuid: string;
  dotNumber: string | number;
}

/** `DELETE /carrier-watchlist/{uuid}` → `204`. */
export function useDeleteCarrierWatchMutation() {
  const invalidate = useInvalidateWatch();
  return useMutation({
    mutationKey: ["carrier-safety", "watch", "delete"],
    mutationFn: ({ watchUuid }: DeleteCarrierWatchVariables) =>
      carrierSafetyApi.deleteWatch(watchUuid),
    onError: (error) => showApiErrorToast(error, "Couldn't stop watching this carrier."),
    onSuccess: (_result, { dotNumber }) => invalidate(dotNumber),
  });
}
