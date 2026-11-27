import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { compensationsApi } from "../api/compensations";
import { compensationKeys } from "../api/query-keys";
import type { CompensationSource } from "../model/types";

/** Compensations for a source record — separate endpoint, not the detail response. */
export const useCompensationsQuery = (source: CompensationSource, sourceUuid: string | null) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: compensationKeys.list(scopeKey, source, sourceUuid ?? ""),
    queryFn: () => compensationsApi.list(source, sourceUuid as string),
    enabled: Boolean(scopeKey) && Boolean(sourceUuid),
  });
};
