"use client";

import { useMemo } from "react";
import { ChevronUp } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

import { useUrlFilterRules } from "@/shared/ui/query-filters";

import { useLiveBoardStatsQuery } from "../hooks/use-live-board-stats";
import { rulesToLiveBoardFilterParams } from "../model/filter-config";
import { LIVE_BOARD_LIMIT_OPTIONS } from "../model/page-size";
import { getStatusInfo } from "../model/status-config";

export interface LiveBoardStatsProps {
  limit: number;
  onLimitChange: (limit: number) => void;
  limitOptions?: readonly number[];
  className?: string;
}

const StatusDot = ({ color }: { color: string }) => (
  <svg
    width="8"
    height="8"
    fill={color}
    viewBox="0 0 8 8"
    xmlns="http://www.w3.org/2000/svg"
    className="shrink-0"
    aria-hidden="true"
  >
    <circle cx="4" cy="4" r="4" />
  </svg>
);

export const LiveBoardStats = ({
  limit,
  onLimitChange,
  limitOptions = LIVE_BOARD_LIMIT_OPTIONS,
  className,
}: LiveBoardStatsProps) => {
  /* Read the panel's rules straight off the URL rather than through props: the
     tiles and the table are siblings on the page, and the URL is the one thing
     they already share. `status` is dropped — the endpoint has no such param,
     and the per-status counts are what it answers. */
  const { rules } = useUrlFilterRules();
  const statsParams = useMemo(() => {
    const { status: _status, dispatcher_uuid, ...rest } = rulesToLiveBoardFilterParams(rules);
    return {
      ...rest,
      // The board's own param type still allows a bare string here (it predates
      // the panel); the endpoint takes the repeatable form only.
      ...(dispatcher_uuid
        ? { dispatcher_uuid: Array.isArray(dispatcher_uuid) ? dispatcher_uuid : [dispatcher_uuid] }
        : {}),
    };
  }, [rules]);

  const { data: stats, isLoading, isError } = useLiveBoardStatsQuery(statsParams);

  const rootClassName = cn(
    "mt-2 flex w-full shrink-0 items-center justify-between gap-4 text-sm text-label-secondary",
    className,
  );

  if (isLoading) {
    return (
      <div className={rootClassName}>
        <span className="text-label-tertiary">Loading stats…</span>
      </div>
    );
  }

  if (isError || !stats) {
    return (
      <div className={rootClassName}>
        <span className="text-label-tertiary">Unable to load stats</span>
      </div>
    );
  }

  return (
    <div className={rootClassName}>
      <div className="scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent flex min-w-0 items-center gap-4 overflow-x-auto">
        <div className="flex shrink-0 items-center gap-2 font-medium">
          <span className="text-label-tertiary">Total Drivers:</span>
          <span className="font-semibold text-label">{stats.total_drivers}</span>
        </div>
        <div className="h-4 w-px shrink-0 bg-line" />
        {stats.status_counts.map(({ status, count }) => {
          const { color, label } = getStatusInfo(status);
          return (
            <div key={status} className="flex shrink-0 items-center gap-2">
              <StatusDot color={color} />
              <span className="text-label-tertiary">{label}:</span>
              <span className="font-semibold text-label">{count}</span>
            </div>
          );
        })}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Select value={String(limit)} onValueChange={(value) => onLimitChange(Number(value))}>
          <SelectTrigger
            icon={ChevronUp}
            className="h-8 w-[74px] rounded-[10px] border-line bg-surface text-xs shadow-none hover:bg-accent/50 focus:ring-0"
          >
            <SelectValue placeholder={String(limit)} />
          </SelectTrigger>
          <SelectContent>
            {limitOptions.map((pageSize) => (
              <SelectItem key={pageSize} value={String(pageSize)}>
                {pageSize}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};
