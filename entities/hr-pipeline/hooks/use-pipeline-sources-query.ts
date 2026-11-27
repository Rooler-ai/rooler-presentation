"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrPipelineApi } from "../api/requests";
import { hrPipelineKeys } from "../api/query-keys";

/**
 * Configured recruitment sources (acquisition channels). Small finite list,
 * cached and reused for source pickers across the app.
 */
export function usePipelineSourcesQuery() {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: hrPipelineKeys.sources(scopeKey),
    queryFn: () => hrPipelineApi.listSources(),
    enabled: Boolean(scopeKey),
    staleTime: 60_000,
  });
}
