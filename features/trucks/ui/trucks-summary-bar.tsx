"use client";

import { StatusSummaryBar } from "@/shared/ui";

import { useTrucksSummaryQuery } from "../hooks/use-trucks-summary-query";
import { TRUCK_STATUS_CONFIG } from "../model/status-config";

/**
 * Status roll-up under the trucks grid, the trailers board's strip: the
 * filtered set's total and one chip per status from `GET /trucks/summary`,
 * never a tally of the loaded rows.
 */
export function TrucksSummaryBar({
  filters,
  search,
  enabled,
  className,
}: {
  filters?: string;
  search?: string;
  enabled?: boolean;
  className?: string;
}) {
  const { data: summary, isLoading } = useTrucksSummaryQuery({ filters, search, enabled });
  const byStatus = summary?.by_status ?? {};
  const chips = TRUCK_STATUS_CONFIG.map((status) => ({
    key: status.apiValue,
    label: status.label,
    color: status.color,
    value: summary ? (byStatus[status.apiValue] ?? 0) : null,
  }));
  return (
    <StatusSummaryBar
      total={summary?.total ?? null}
      chips={chips}
      isLoading={isLoading}
      className={className}
    />
  );
}
