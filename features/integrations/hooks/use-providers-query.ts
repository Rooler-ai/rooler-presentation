import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { integrationsKeys } from "../api/query-keys";
import {
  type ProviderRead,
  integrationsListIntegrationProviders,
} from "../api/integrations-requests";
import type { OwnerScope } from "../model/types";

interface UseProvidersQueryOptions {
  scope?: OwnerScope;
  category?: string | null;
}

/** Catalog of installable providers, optionally filtered by scope/category. */
export const useProvidersQuery = ({ scope, category }: UseProvidersQueryOptions = {}) => {
  const scopeKey = useScopeKey();

  return useQuery<ProviderRead[]>({
    queryKey: integrationsKeys.providers(scopeKey, { scope, category }),
    queryFn: () =>
      integrationsListIntegrationProviders({
        scope: scope ?? undefined,
        category: category ?? undefined,
      }),
  });
};
