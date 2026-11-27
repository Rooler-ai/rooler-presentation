import type { QueryClient } from "@tanstack/react-query";

import type { PageArBatchSummaryRead, ArBatchRead } from "@/shared/api/generated/models";
import type { ScopeKey } from "@/shared/tenancy";

import { arBatchesKeys } from "../api/query-keys";
import type { ArBatchPostingStreamStatusPayload } from "../model/ar-batch-post-status-stream";

export function patchArBatchPostingInCache(
  queryClient: QueryClient,
  scopeKey: ScopeKey,
  batchUuid: string,
  payload: ArBatchPostingStreamStatusPayload,
): void {
  const { status, batchSnapshot } = payload;

  queryClient.setQueryData(
    arBatchesKeys.detail(scopeKey, batchUuid),
    (old: ArBatchRead | undefined) => (old ? { ...old, ...(batchSnapshot ?? {}), status } : old),
  );

  queryClient.setQueriesData(
    { queryKey: arBatchesKeys.lists(scopeKey) },
    (old: PageArBatchSummaryRead | undefined) => {
      if (!old) return old;
      const items = old.items ?? [];
      if (!items.some((item) => item.uuid === batchUuid)) return old;
      return {
        ...old,
        items: items.map((item) =>
          item.uuid === batchUuid ? { ...item, ...(batchSnapshot ?? {}), status } : item,
        ),
      };
    },
  );
}

export async function invalidateArBatchPostingQueries(
  queryClient: QueryClient,
  scopeKey: ScopeKey,
  batchUuid: string,
): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: arBatchesKeys.detail(scopeKey, batchUuid),
    }),
    queryClient.invalidateQueries({
      queryKey: arBatchesKeys.all(scopeKey),
    }),
    queryClient.invalidateQueries({
      queryKey: arBatchesKeys.loads(scopeKey, batchUuid),
    }),
  ]);
}
