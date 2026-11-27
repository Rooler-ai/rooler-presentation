import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { factoringProvidersApi } from "../api/factoring-providers";
import { factoringProvidersKeys } from "../api/query-keys";
import type { FactoringProvidersListFactoringProvidersParams } from "@/shared/api/generated/models";

export type FactoringProvidersQueryParams = FactoringProvidersListFactoringProvidersParams;

export type UseFactoringProviderQueryOptions = {
  enabled?: boolean;
};

/**
 * The provider catalog. Org-wide data behind a token only, so nothing about the
 * company selection gates it; the scope key stays in the key because every
 * scoped factory takes one (one harmless refetch per selection change).
 */
export const useFactoringProvidersQuery = (params: FactoringProvidersQueryParams = {}) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: factoringProvidersKeys.list(scopeKey, params),
    queryFn: () => factoringProvidersApi.listFactoringProviders(params),
  });
};

export const useFactoringProviderQuery = (
  providerUuid: string | null,
  opts?: UseFactoringProviderQueryOptions,
) => {
  const scopeKey = useScopeKey();
  const baseEnabled = Boolean(providerUuid);
  const enabled = opts?.enabled !== undefined ? baseEnabled && opts.enabled : baseEnabled;

  return useQuery({
    queryKey: factoringProvidersKeys.detail(scopeKey, providerUuid ?? ""),
    queryFn: () => factoringProvidersApi.getFactoringProvider(providerUuid!),
    enabled,
  });
};
