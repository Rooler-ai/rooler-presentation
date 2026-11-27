/**
 * Driver terminations over time
 * (docs/guides/changes/api-changes-driver-terminations-and-pay-comparison-2026-09.md §1).
 *
 * A termination is a `DriverContract` that was actively ended — deliberately
 * NOT a contract that merely expired on its own, and NOT tied to an
 * `OffboardingProcess` completing (that workflow can be skipped, cancelled, or
 * never started for a termination that happened anyway).
 *
 * `period` is the first of the month, one point per month, so the series plots
 * straight onto a line without any bucketing of ours.
 *
 * Known gap: there is no voluntary/involuntary split anywhere in the data model
 * — `OffboardingReason` is free text a company typed in, with no flag behind it.
 * Splitting the line that way needs a new backend field first, so don't invent
 * the distinction here.
 */

import { analyticsDriverTerminationsEndpoint } from "@/shared/api/generated/analytics/analytics";

import type { AnalyticsRangeParams } from "../model/types";

export interface DriverTerminationPoint {
  /** ISO `yyyy-mm-01` — the month this count belongs to. */
  period: string;
  count: number;
}

export async function getDriverTerminations(
  params: AnalyticsRangeParams,
): Promise<DriverTerminationPoint[]> {
  const rows = await analyticsDriverTerminationsEndpoint({
    start_date: params.rangeStart,
    end_date: params.rangeEnd,
  });
  return (
    rows
      .map((row) => ({ period: row.period, count: row.terminated_count }))
      // The endpoint's order isn't part of its contract; a line chart needs time
      // ascending or it draws itself backwards.
      .sort((a, b) => a.period.localeCompare(b.period))
  );
}
