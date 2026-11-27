"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { fleetMaintenanceApi } from "../api/requests";
import { fleetMaintenanceKeys } from "../api/query-keys";

export function useMaintenanceDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: fleetMaintenanceKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => fleetMaintenanceApi.get(uuid!),
    enabled: Boolean(scopeKey && uuid),
  });
}

export function useMaintenanceRecordsQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: fleetMaintenanceKeys.records(scopeKey, uuid ?? ""),
    queryFn: () => fleetMaintenanceApi.records(uuid!),
    enabled: Boolean(scopeKey && uuid),
  });
}
