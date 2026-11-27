import { useMutation, useQueryClient } from "@tanstack/react-query";
import { safetyKeys } from "@/entities/safety";
import type {
  ClaimUpdate as SafetyClaimPayload,
  ClaimCreate as SafetyClaimCreatePayload,
} from "@/shared/api/generated/models";
import { claimsApi } from "../api/claims";
import type { ClaimAutoCreateBody } from "../api/safety-claims";
import { claimsKeys } from "../api/query-keys";
import { patchClaimInListCacheEntry } from "../lib/patch-claims-list-cache";
import { useScopeKey } from "@/shared/tenancy";
import type { QueryScope } from "@/shared/api/create-query-keys";

type QueryClient = ReturnType<typeof useQueryClient>;

/**
 * Refetch every claims read after a write: the feature's own keys (the scoped
 * tabs) and the Safety board's — the claims area and the
 * tab badges — which `useSafetyRealtime` would otherwise only reach when the
 * backend's channel is on.
 */
const invalidateClaims = (queryClient: QueryClient, scopeKey: QueryScope) => {
  void queryClient.invalidateQueries({ queryKey: claimsKeys.all(scopeKey) });
  void queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "claims") });
  void queryClient.invalidateQueries({ queryKey: safetyKeys.summary(scopeKey) });
};

export const usePatchClaimMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, payload }: { uuid: string; payload: Partial<SafetyClaimPayload> }) =>
      claimsApi.update(uuid, payload),

    onMutate: async ({ uuid, payload }) => {
      await queryClient.cancelQueries({ queryKey: claimsKeys.all(scopeKey) });

      const listSnapshot = queryClient.getQueriesData({
        queryKey: claimsKeys.lists(scopeKey),
      });

      queryClient.setQueriesData({ queryKey: claimsKeys.lists(scopeKey) }, (prev: unknown) =>
        patchClaimInListCacheEntry(prev, uuid, payload),
      );

      return { listSnapshot };
    },

    onError: (_err, _vars, ctx) => {
      ctx?.listSnapshot.forEach(([key, data]) => {
        queryClient.setQueryData(key, data);
      });
    },

    onSettled: () => {
      invalidateClaims(queryClient, scopeKey);
    },
  });
};

export const useCreateClaimMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (payload: SafetyClaimCreatePayload) => claimsApi.create(payload),
    onSuccess: () => {
      invalidateClaims(queryClient, scopeKey);
    },
  });
};

/**
 * Create a claim from uploaded documents — the backend reads the claim number,
 * incident date, type, address and amount off them. Workflow fields (stage,
 * status, fees, contacts) are never guessed, so the claim lands with the
 * backend's defaults and is finished on its detail page.
 */
export const useCreateClaimAutoMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (body: ClaimAutoCreateBody) => claimsApi.createAuto(body),
    onSuccess: () => {
      invalidateClaims(queryClient, scopeKey);
    },
  });
};
