"use client";

import { cn } from "@/shared/lib/cn";
import type { LoadSummaryRead } from "@/shared/api/generated/models";

import { LOAD_SUMMARY_LABELS, toLoadSummaryCells } from "../lib/summary-figures";

export interface LoadsSummaryBarProps {
  summary: LoadSummaryRead | undefined;
  isLoading?: boolean;
  className?: string;
}

/**
 * Totals over the loads the table is showing (Figma 2760:41835) — a compact
 * inline row of `label: value` pairs under the grid, same size and unboxed
 * treatment as the live board's footer: no card border, background, or
 * stacked two-line cells.
 *
 * Every figure covers the whole filtered set, not the visible page, which is
 * why it comes from `GET /loads/summary` rather than a sum of the loaded rows.
 *
 * `driver_gross` is here and `driver_pay` deliberately is not: the first is the
 * gross a driver's pay is computed from, the second is what payroll has already
 * paid, and they are not comparable until a pay period closes. Showing them
 * side by side would invite reading the gap as a shortfall.
 */
export function LoadsSummaryBar({ summary, isLoading = false, className }: LoadsSummaryBarProps) {
  const cells = summary ? toLoadSummaryCells(summary) : null;

  return (
    <div
      className={cn(
        "flex w-full shrink-0 items-center gap-4 overflow-x-auto text-sm text-label-secondary",
        className,
      )}
    >
      {(cells ?? LOAD_SUMMARY_LABELS.map((label) => ({ label, value: "" }))).map((cell) => (
        <div key={cell.label} className="flex shrink-0 items-center gap-2">
          <span className="text-label-tertiary">{cell.label}:</span>
          {cell.value ? (
            <span className="font-semibold text-label">{cell.value}</span>
          ) : (
            <span
              aria-hidden="true"
              className={cn("h-4 w-16 rounded bg-line", isLoading && "animate-pulse")}
            />
          )}
        </div>
      ))}
    </div>
  );
}
