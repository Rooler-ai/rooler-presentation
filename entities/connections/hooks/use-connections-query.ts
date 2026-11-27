"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { connectionsApi } from "../api/connections";
import { connectionKeys } from "../api/query-keys";

/** Caller's usable connections (company ∪ personal) — the API returns the union in one call. */
export function useConnectionsQuery() {
  const scopeKey = useScopeKey();
  // Consumers outside the integrations page (fuel-card forms, the driver
  // wizard) only want to know whether a provider is linked — without
  // `integration:read` the answer is "no", not a 403.
  const canRead = useCan(PERMISSIONS.INTEGRATION_READ);
  return useQuery({
    queryKey: connectionKeys.list(scopeKey),
    queryFn: () => connectionsApi.list(),
    enabled: canRead,
  });
}
