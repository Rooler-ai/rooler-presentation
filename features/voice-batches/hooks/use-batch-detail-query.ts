"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { voiceBatchesApi } from "../api/requests";
import { voiceBatchesKeys } from "../api/query-keys";
import { BATCH_STATUS_CONFIG } from "../model/batch-status-config";
import type { BatchStatus } from "../model/types";

export function useBatchDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: voiceBatchesKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => voiceBatchesApi.get(uuid!),
    enabled: Boolean(scopeKey && uuid),
    // Poll only while the batch is still dispatching — mirrors the calls detail
    // behavior so terminal batches don't waste requests.
    refetchInterval: (q) => {
      const data = q.state.data;
      if (!data) return 3000;
      return BATCH_STATUS_CONFIG[data.batch.status as BatchStatus]?.isActive ? 4000 : false;
    },
  });
}
