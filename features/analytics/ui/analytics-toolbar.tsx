"use client";

import type { ReactNode } from "react";
import { format } from "date-fns";

import { Button } from "@/shared/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconRefreshCw } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { isPeriodToDate } from "../hooks/use-analytics";
import { useAnalyticsFreshness } from "../hooks/use-analytics-freshness";
import type { AnalyticsPeriod } from "../model/types";
import { AnalyticsPeriodPicker } from "./analytics-period-picker";

export interface AnalyticsToolbarProps {
  period: AnalyticsPeriod;
  onPeriodChange: (period: AnalyticsPeriod) => void;
  /** Off on a tab without a period (the FMCSA record is its own 24-month window). */
  showPeriod?: boolean;
  /**
   * The organization's company picker, the page passes it in (a feature
   * cannot import the widget): the global `?company=` selection every figure
   * on the page depends on, shown where the figures are.
   */
  companyPicker?: ReactNode;
}

/**
 * The analytics header's right-hand side: when the figures were last fetched
 * and a way to fetch them again, the company picker (which companies the
 * figures cover), and the period picker with a "to date" mark while the
 * period runs past today.
 */
export function AnalyticsToolbar({
  period,
  onPeriodChange,
  showPeriod = true,
  companyPicker,
}: AnalyticsToolbarProps) {
  const { updatedAt, isFetching, refresh } = useAnalyticsFreshness();
  const toDate = showPeriod && isPeriodToDate(period);

  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="flex items-center gap-1 text-xs text-label-tertiary">
        {updatedAt ? (
          <span className="hidden whitespace-nowrap sm:inline">
            Updated {format(updatedAt, "HH:mm")}
          </span>
        ) : null}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 cursor-pointer"
              onClick={refresh}
              disabled={isFetching}
              aria-label="Refresh the figures"
            >
              <IconRefreshCw
                className={cn("size-4", isFetching && "animate-spin")}
                aria-hidden="true"
              />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Fetch every report again</TooltipContent>
        </Tooltip>
      </div>

      {companyPicker}

      {showPeriod ? (
        <div className="flex items-center gap-2">
          {toDate ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex h-6 cursor-default items-center rounded-full border border-line bg-surface-secondary px-2 text-xs font-medium text-label-secondary">
                  to date
                </span>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                The period runs past today. Figures cover the days that have happened, and every
                comparison is against the same number of days before.
              </TooltipContent>
            </Tooltip>
          ) : null}
          <AnalyticsPeriodPicker value={period} onChange={onPeriodChange} />
        </div>
      ) : null}
    </div>
  );
}
