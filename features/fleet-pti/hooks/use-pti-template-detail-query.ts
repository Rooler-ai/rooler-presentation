"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { fleetPtiApi } from "../api/requests";
import { fleetPtiKeys } from "../api/query-keys";

export function usePtiTemplateDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: fleetPtiKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => fleetPtiApi.get(uuid!),
    enabled: Boolean(scopeKey && uuid),
  });
}
