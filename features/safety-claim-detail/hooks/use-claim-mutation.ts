import { useCallback } from "react";
import { hashKey, useMutation, useQueryClient } from "@tanstack/react-query";

import { safetyKeys, type SafetyKeyRoot } from "@/entities/safety";
import { claimsUpdateExistingClaim } from "@/shared/api/generated/claims/claims";
import type { ClaimDetailRead, ClaimUpdate } from "@/shared/api/generated/models";

import { claimDetailKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/**
 * After a claim write: put a returned `ClaimDetailRead` in the cache, then
 * invalidate the Claims area (list, summary cards, this claim's tasks and
 * activity — and the detail itself when the write didn't return it) and the
 * Safety summary. Realtime is off on the backend, so this is the refresh.
 */
export const useClaimRefresh = (claimUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useCallback(
    async (detail?: ClaimDetailRead | null, extraAreas: readonly SafetyKeyRoot[] = []) => {
      const detailKey = claimDetailKeys.detail(scopeKey, claimUuid);
      const detailHash = hashKey(detailKey);
      if (detail) queryClient.setQueryData(detailKey, detail);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: safetyKeys.area(scopeKey, "claims"),
          // A detail the write just returned is already current.
          predicate: (query) => !detail || query.queryHash !== detailHash,
        }),
        queryClient.invalidateQueries({ queryKey: safetyKeys.summary(scopeKey) }),
        ...extraAreas.map((area) =>
          queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, area) }),
        ),
      ]);
    },
    [queryClient, scopeKey, claimUuid],
  );
};

interface ClaimMutationOptions<TResult> {
  /** Pick the `ClaimDetailRead` out of the response (writes that return it). */
  toDetail?: (result: TResult) => ClaimDetailRead | null | undefined;
  /** Other Safety areas the write moves (an attorney turns the file's hold on). */
  areas?: readonly SafetyKeyRoot[];
}

/**
 * One claim write. Toasts and inline errors stay with the caller
 * (`mutate(vars, { onSuccess, onError })`).
 */
export const useClaimMutation = <TVars, TResult>(
  claimUuid: string,
  mutationFn: (vars: TVars) => Promise<TResult>,
  options: ClaimMutationOptions<TResult> = {},
) => {
  const refresh = useClaimRefresh(claimUuid);
  const { toDetail, areas } = options;
  return useMutation({
    mutationFn,
    onSuccess: (result) => refresh(toDetail ? toDetail(result) : null, areas),
  });
};

/**
 * `PATCH /claims/{uuid}`. It returns `ClaimRead` (the list row), not the
 * detail, so the detail is refetched with the rest of the area.
 */
export const usePatchClaim = (claimUuid: string, areas?: readonly SafetyKeyRoot[]) =>
  useClaimMutation(claimUuid, (body: ClaimUpdate) => claimsUpdateExistingClaim(claimUuid, body), {
    areas,
  });
