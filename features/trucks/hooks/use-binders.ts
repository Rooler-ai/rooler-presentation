import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { QueryScope } from "@/shared/api/create-query-keys";
import type { BinderDetailRead } from "@/shared/api/generated/models";
import {
  fleetBindersGetBinder,
  fleetBindersListBinders,
  fleetBindersListScans,
  fleetBindersReplaceCode,
  fleetBindersSetVisibility,
} from "@/shared/api/generated/fleet-binders/fleet-binders";

import { trucksKeys } from "../api/query-keys";
import type { BinderListFilter } from "../model/binder";
import { useScopeKey } from "@/shared/tenancy";

/**
 * Truck binders (§38, `docs/guides/fleet/03-binders.md`). No realtime: every
 * write refreshes the binder queries and the truck's overview (its Documents
 * card counts the binder's slots). Errors are the caller's to show with
 * `showApiErrorToast` — the backend's `detail` is written for people.
 */

/** Fleet · Binders: the four count cards and the rows (plain params, not querykit; sorted by the server). */
export function useBindersQuery({ status, search }: { status: BinderListFilter; search: string }) {
  const scopeKey = useScopeKey();
  const trimmed = search.trim();
  return useQuery({
    queryKey: trucksKeys.bindersList(scopeKey, { status, search: trimmed }),
    queryFn: () =>
      fleetBindersListBinders({ status, search: trimmed === "" ? undefined : trimmed }),
    enabled: Boolean(scopeKey),
    placeholderData: (previous) => previous,
  });
}

/** One truck's binder: groups of documents, the not-needed list, the footer, the live QR (null before the first print). */
export function useBinderQuery(truckUuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: trucksKeys.binder(scopeKey, truckUuid ?? ""),
    queryFn: () => fleetBindersGetBinder(truckUuid!),
    enabled: Boolean(scopeKey && truckUuid),
  });
}

/** One truck's scan log, newest first (kept 90 days). */
export function useBinderScansQuery(truckUuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: trucksKeys.binderScans(scopeKey, truckUuid ?? ""),
    queryFn: () => fleetBindersListScans(truckUuid!),
    enabled: Boolean(scopeKey && truckUuid),
    // No realtime: a scan happens elsewhere (the officer's phone, the "See what
    // the officer sees" tab), so refetch whenever the log is shown again.
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
}

/** Refresh every binder query and the truck's overview after a write. */
function useRefreshBinder(truckUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: trucksKeys.bindersAll(scopeKey) }),
      queryClient.invalidateQueries({ queryKey: trucksKeys.overview(scopeKey, truckUuid) }),
    ]);
}

/** Key of the visibility mutation — rows read every in-flight toggle with `useMutationState`. */
export const binderVisibilityMutationKey = (scopeKey: QueryScope, truckUuid: string) =>
  [...trucksKeys.binder(scopeKey, truckUuid), "visibility"] as const;

/**
 * "Shown when scanned" for one document on one truck (`truck:update`). The
 * answer is the whole binder, written straight into the cache so the switch
 * doesn't flicker; the list refetches for its counts.
 */
export function useBinderVisibilityMutation(truckUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const refresh = useRefreshBinder(truckUuid);
  return useMutation({
    mutationKey: binderVisibilityMutationKey(scopeKey, truckUuid),
    mutationFn: ({ documentType, shown }: { documentType: string; shown: boolean }) =>
      fleetBindersSetVisibility(truckUuid, documentType, { shown }),
    onSuccess: (binder: BinderDetailRead) => {
      queryClient.setQueryData(trucksKeys.binder(scopeKey, truckUuid), binder);
      void refresh();
    },
  });
}

/**
 * Replace the truck's QR code (`truck:update`): the sticker in the cab stops
 * working at once and the next card carries the new code. Optional reason
 * (≤ 500 chars). The answer's `message` is the toast.
 */
export function useReplaceBinderCodeMutation(truckUuid: string) {
  const refresh = useRefreshBinder(truckUuid);
  return useMutation({
    mutationFn: (reason: string | null) =>
      fleetBindersReplaceCode(truckUuid, reason ? { reason } : null),
    onSuccess: () => refresh(),
  });
}

/** After a card download: the first print creates the code, so the binder's `qr` changes. */
export function useRefreshBinderAfterPrint(truckUuid: string) {
  return useRefreshBinder(truckUuid);
}
