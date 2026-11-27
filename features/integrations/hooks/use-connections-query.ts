import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { integrationsKeys } from "../api/query-keys";
import {
  type ConnectionListResponse,
  integrationsListConnections,
} from "../api/integrations-requests";

/**
 * Caller's usable connections: the organization's, the selected companies'
 * and the caller's own (`GET /integrations/connections` with no scope). The
 * API decides which are visible; the page split happens client-side
 * (`isListedInScope`) because the backend returns the union in a single call.
 * Keyed by the scope key — the company rows follow the selection.
 */
export const useConnectionsQuery = () => {
  const scopeKey = useScopeKey();

  return useQuery<ConnectionListResponse>({
    queryKey: integrationsKeys.connections(scopeKey),
    queryFn: () => integrationsListConnections(),
  });
};
