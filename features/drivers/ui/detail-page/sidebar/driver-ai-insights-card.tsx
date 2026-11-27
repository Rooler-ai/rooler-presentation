"use client";

import type { DriverRead } from "@/shared/api/generated/models";
import { AiInsightsCard } from "@/shared/ui";

import { useDriverAiSummaryQuery } from "../../../hooks/use-driver-ai-summary-query";
import { isPoolAsset } from "@/shared/lib";

/**
 * "AI Insights" sidebar teaser (Figma 1402:104991) — the driver's briefing off
 * `GET /drivers/{uuid}/ai-summary`, the same endpoint family the truck and
 * trailer pages read. A pool driver has no employer to brief about (the route
 * 409s), so nothing is asked and the card says why.
 */
export function DriverAiInsightsCard({
  driverUuid,
  driver,
}: {
  driverUuid: string;
  /** The loaded driver; until it is here the briefing waits (a pool driver asks for none). */
  driver?: DriverRead | null;
}) {
  const isPool = driver ? isPoolAsset(driver) : false;
  const { data, isLoading, isError } = useDriverAiSummaryQuery(driverUuid, {
    enabled: Boolean(driver) && !isPool,
  });

  if (isPool) {
    return <AiInsightsCard>Assign this driver to a company to get AI insights.</AiInsightsCard>;
  }
  return (
    <AiInsightsCard markdown={data ?? null} isLoading={isLoading || !driver} isError={isError} />
  );
}
