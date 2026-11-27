"use client";

import { StatusSummaryBar } from "@/shared/ui";

import { useWorkOrdersSummaryQuery } from "../hooks/use-work-orders-summary-query";
import { WORK_ORDER_STATUS_CONFIG } from "../model/status-config";

/**
 * Status roll-up under the work orders grid, the trailers board's strip: the
 * filtered set's total and one chip per status from
 * `GET /fleet/work-orders/summary`, never a tally of the loaded rows.
 */
export function WorkOrdersSummaryBar({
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
  const { data: summary, isLoading } = useWorkOrdersSummaryQuery({ filters, search, enabled });
  const byStatus = summary?.by_status ?? {};
  const chips = WORK_ORDER_STATUS_CONFIG.map((status) => ({
    key: status.value,
    label: status.label,
    color: status.color,
    value: summary ? (byStatus[status.value] ?? 0) : null,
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
