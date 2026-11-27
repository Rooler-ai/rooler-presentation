"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { voiceBatchesApi } from "../api/requests";
import { voiceBatchesKeys } from "../api/query-keys";
import { mapApiBatchToRow } from "../model/batch-row";
import { BATCH_STATUS_CONFIG } from "../model/batch-status-config";
import type { BatchStatus } from "../model/types";

export function useBatchesQuery() {
  const scopeKey = useScopeKey();
  const query = useQuery({
    queryKey: voiceBatchesKeys.list(scopeKey),
    queryFn: () => voiceBatchesApi.list(),
    enabled: Boolean(scopeKey),
    refetchInterval: (q) => {
      const data = q.state.data;
      if (!data) return false;
      const anyActive = data.some((b) => BATCH_STATUS_CONFIG[b.status as BatchStatus]?.isActive);
      return anyActive ? 4000 : false;
    },
  });

  const rows = useMemo(() => (query.data ?? []).map(mapApiBatchToRow), [query.data]);

  return { ...query, rows, total: rows.length };
}
