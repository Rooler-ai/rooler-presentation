"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { driversDriverAiSummary } from "@/shared/api/generated/drivers/drivers";

import { driversKeys } from "../api/query-keys";

/**
 * The driver's AI status briefing — `GET /drivers/{uuid}/ai-summary`, plain
 * text that may carry markdown. The vehicle pages read the same shape from
 * their own twin of this endpoint.
 *
 * Not retried: a model failure is a 502, and the briefing decorates a page
 * whose real content sits beside it.
 *
 * `enabled: false` for a pool driver: the route answers 409 for one (no
 * employer to brief about), and the card says so instead of asking.
 */
export function useDriverAiSummaryQuery(
  driverUuid: string | null,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: [...driversKeys.detail(scopeKey, driverUuid ?? ""), "ai-summary"],
    queryFn: () => driversDriverAiSummary(driverUuid!),
    // Axios JSON-parses any parseable body, so a briefing that happens to be
    // valid JSON arrives as an object — treat it as "no briefing" (QF-12).
    select: (raw) => (typeof raw === "string" ? raw : null),
    enabled: enabled && Boolean(scopeKey && driverUuid),
    retry: false,
  });
}
