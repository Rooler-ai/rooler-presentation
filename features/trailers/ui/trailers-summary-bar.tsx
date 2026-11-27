"use client";

import type { TrailerSummaryRead } from "@/shared/api/generated/models";
import { StatusSummaryBar, type StatusSummaryChip } from "@/shared/ui";

import { TRAILER_STATUS_CONFIG } from "../model/status-config";

const counts = (source: unknown): Record<string, unknown> =>
  (source as Record<string, unknown>) ?? {};

function statusChips(summary: TrailerSummaryRead | undefined): StatusSummaryChip[] {
  const by = counts(summary?.by_status);
  return TRAILER_STATUS_CONFIG.map((status) => ({
    key: status.apiValue,
    label: status.label,
    color: status.color,
    value: summary ? Number(by[status.apiValue] ?? 0) : null,
  }));
}

export interface TrailersSummaryBarProps {
  summary: TrailerSummaryRead | undefined;
  isLoading?: boolean;
  className?: string;
}

/**
 * Status roll-up under the trailers grid on the shared `StatusSummaryBar`.
 * Every figure covers the whole filtered set, not just the rows currently
 * loaded, which is why it comes from `GET /trailers/summary` rather than a
 * tally of `rows`.
 */
export function TrailersSummaryBar({
  summary,
  isLoading = false,
  className,
}: TrailersSummaryBarProps) {
  return (
    <StatusSummaryBar
      total={summary?.total ?? null}
      chips={statusChips(summary)}
      isLoading={isLoading}
      className={className}
    />
  );
}
