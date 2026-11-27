"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { dispatchersApi, type DispatcherUpdateBody } from "../api/dispatcher-requests";
import { dispatcherKeys } from "../api/query-keys";

/**
 * `PATCH /dispatchers/{uuid}` — the 1–5 `rating` and `phone_2` (`null` clears
 * either; BAC-429). The answer is the fresh read, written straight into the
 * detail's cache; every scope's lists refetch (the list carries both fields),
 * and so does the member's activity log — the PATCH writes a `rating_set` /
 * `phone_2_set` (`…_cleared`) entry (BAC-517). Errors are the caller's to show.
 */
export function useUpdateDispatcherMutation(uuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: DispatcherUpdateBody) => dispatchersApi.updateDispatcher(uuid, body),
    onSuccess: (dispatcher) => {
      queryClient.setQueryData(dispatcherKeys.detail(scopeKey, uuid), dispatcher);
      void queryClient.invalidateQueries({
        queryKey: dispatcherKeys.root(),
        predicate: (query) => query.queryKey[2] === "list" || query.queryKey[2] === "activity",
      });
    },
  });
}
