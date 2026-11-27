"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { trailersTrailerAiSummary } from "@/shared/api/generated/trailers/trailers";

import { trailersKeys } from "../api/query-keys";

/**
 * The trailer's AI status briefing — `GET /trailers/{uuid}/ai-summary`, plain
 * text that may carry markdown.
 *
 * The backend gathers the snapshot (dispatch, maintenance, safety, finance)
 * itself and serves a Redis-cached result, so this is a plain read; `?refresh=true`
 * would regenerate it, which no surface asks for yet.
 *
 * A model failure is a 502, and a briefing is decoration on a page whose real
 * content sits beside it — so it is not retried, and the card shows its own
 * quiet failure line rather than an error toast.
 *
 * `enabled: false` for a pool trailer: the route answers 409 for one (no
 * company to brief about), and the card says so instead of asking.
 */
export function useTrailerAiSummaryQuery(
  trailerUuid: string | null,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: [...trailersKeys.detail(scopeKey, trailerUuid ?? ""), "ai-summary"],
    queryFn: () => trailersTrailerAiSummary(trailerUuid!),
    // Axios JSON-parses any parseable body, so a briefing that happens to be
    // valid JSON arrives as an object — treat it as "no briefing" (QF-12).
    select: (raw) => (typeof raw === "string" ? raw : null),
    enabled: enabled && Boolean(scopeKey && trailerUuid),
    retry: false,
  });
}
