import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import {
  integrationsGetIntegrationProvider,
  type ProviderDetailRead,
} from "../api/integrations-requests";
import { integrationsKeys } from "../api/query-keys";

/**
 * One catalog row plus the caller's own connections to it. 404 when the
 * provider is unknown, hidden in this environment or disabled.
 */
export const useProviderDetailQuery = (key: string) => {
  const scopeKey = useScopeKey();

  return useQuery<ProviderDetailRead>({
    queryKey: integrationsKeys.providerDetail(scopeKey, key),
    queryFn: () => integrationsGetIntegrationProvider(key),
    enabled: key !== "",
  });
};
