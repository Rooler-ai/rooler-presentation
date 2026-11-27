"use client";

import { useEffect, useState } from "react";
import { endOfWeek, format, startOfWeek } from "date-fns";

import type { GrossBoardStatsResponse } from "@/entities/gross-board/model/types";
import { grossBoardApi } from "@/features/gross-board/api/gross-board";
import { logger } from "@/shared/lib";
import { useScopeKey } from "@/shared/tenancy";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";

export interface CalendarStatsBarProps {
  currentDate: Date;
}

/** Weekly Total Revenue / Total Miles / RPM chips on the left of the calendar toolbar. */
export function CalendarStatsBar({ currentDate }: CalendarStatsBarProps) {
  const [calendarStats, setCalendarStats] = useState<GrossBoardStatsResponse | null>(null);
  const [calendarStatsLoading, setCalendarStatsLoading] = useState(false);
  // Bumped by Retry — re-runs the fetch for the same week.
  const [retryToken, setRetryToken] = useState(0);
  // The totals are the selected companies' (the interceptor's `X-Company-IDs`
  // comes from the URL): a `?company=` change re-reads them for the same week.
  const scopeKey = useScopeKey();

  // Fetch calendar stats when the week or the company selection changes
  useEffect(() => {
    const fetchCalendarStats = async () => {
      try {
        setCalendarStatsLoading(true);
        const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
        const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 });
        const startDate = format(weekStart, "yyyy-MM-dd");
        const endDate = format(weekEnd, "yyyy-MM-dd");

        const stats = await grossBoardApi.getStats({ start_date: startDate, end_date: endDate });
        setCalendarStats(stats);
      } catch (error) {
        // Raw apiClient call: the only report for a 400 or a local throw, a no-op for
        // what the interceptor already reported. Clear the previous week's numbers so
        // the strip shows the failure instead of stale totals (F054, F093).
        logger.captureException(error, { source: "calendar/stats" });
        setCalendarStats(null);
      } finally {
        setCalendarStatsLoading(false);
      }
    };

    void fetchCalendarStats();
  }, [currentDate, retryToken, scopeKey]);

  if (calendarStatsLoading) {
    return (
      <div className="flex items-center gap-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-[140px] rounded-[10px]" />
        ))}
      </div>
    );
  }

  if (!calendarStats) {
    return (
      <div className="flex items-center gap-2 text-sm text-label-secondary">
        <span>Unable to load stats</span>
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto p-0"
          onClick={() => setRetryToken((n) => n + 1)}
        >
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatChip
        label="Total Revenue:"
        value={`$${calendarStats.total_revenue?.toLocaleString() ?? "0"}`}
      />
      <StatChip label="Total Miles:" value={calendarStats.total_miles?.toLocaleString() ?? "0"} />
      <StatChip label="RPM:" value={`$${calendarStats.rpm?.toFixed(2) ?? "0.00"}`} />
    </div>
  );
}

/** `label | value` chip of the toolbar's stats group (Figma 4994:79691). */
function StatChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex h-9 shrink-0 items-center overflow-hidden rounded-[10px] border border-line text-sm leading-5 font-medium whitespace-nowrap">
      <span className="flex h-full items-center bg-surface-secondary px-2 text-label-secondary">
        {label}
      </span>
      <span className="px-2 text-label">{value}</span>
    </div>
  );
}
