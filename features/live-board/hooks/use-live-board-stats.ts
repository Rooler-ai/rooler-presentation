import { useQuery } from "@tanstack/react-query";
import { liveBoardApi } from "../api/live-board";
import { liveBoardKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";
import type { LiveBoardGetLiveBoardStatsEndpointParams as LiveBoardStatsParams } from "@/shared/api/generated/models";
import type { LiveBoardStatsResponse } from "@/features/live-board/model/types";

/**
 * Driver totals + per-status counts. Pass the board's filter params so the
 * tiles count the same drivers the table lists; omit them for the whole
 * company. `status` is not among them — the counts per status are the answer.
 */
export function useLiveBoardStatsQuery(params: LiveBoardStatsParams = {}) {
  const scopeKey = useScopeKey();

  return useQuery<LiveBoardStatsResponse>({
    queryKey: liveBoardKeys.stats(scopeKey, params),
    queryFn: () => liveBoardApi.getStats(params),
    enabled: Boolean(scopeKey),
  });
}
