"use client";

import { useMemo } from "react";

import { Button } from "@/shared/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { SegmentedControl } from "@/shared/ui";
import { QueryFilterError } from "@/shared/ui/query-filters";

import {
  useHiringScheduleFilters,
  useHiringScheduleQuery,
  useHiringScheduleRealtime,
} from "../hooks/use-hiring-schedule";
import { groupEventsByDay } from "../lib/schedule";
import { SCHEDULE_EVENT_STATES, SCHEDULE_STEP_FILTERS } from "../model/schedule";
import { ScheduleAgenda } from "./schedule-agenda";
import { ScheduleRangePicker } from "./schedule-range-picker";
import { useScopeKey } from "@/shared/tenancy";

const ALL_STATES = "all";

/** The window picker for the page header's action slot. */
export function HiringScheduleRangeControl() {
  const { filters, setRange } = useHiringScheduleFilters();
  return <ScheduleRangePicker value={filters.range} onChange={setRange} />;
}

/**
 * HR › Hiring schedule — every case's orientations and road tests in the window,
 * soonest first, grouped by the day they fall on in their own zone. Step pills and
 * a state filter narrow it on the server; the window lives in the page header.
 */
export function HiringScheduleBoard() {
  const scopeKey = useScopeKey() ?? "";
  const { filters, setStep, setState } = useHiringScheduleFilters();
  useHiringScheduleRealtime();

  const {
    rows,
    total,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useHiringScheduleQuery(filters);

  const days = useMemo(() => groupEventsByDay(rows), [rows]);

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          ariaLabel="Event type"
          value={filters.step}
          onValueChange={setStep}
          options={SCHEDULE_STEP_FILTERS}
        />
        <div className="flex items-center gap-3">
          {!isLoading && !isError ? (
            <span className="text-sm text-label-secondary">
              {total} {total === 1 ? "event" : "events"}
            </span>
          ) : null}
          <Select
            value={filters.state ?? ALL_STATES}
            onValueChange={(value) => setState(value === ALL_STATES ? null : value)}
          >
            <SelectTrigger aria-label="State" className="h-9 w-[180px] rounded-[10px] shadow-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_STATES}>All states</SelectItem>
              {SCHEDULE_EVENT_STATES.map((state) => (
                <SelectItem key={state.value} value={state.value}>
                  {state.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load the hiring schedule"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />

      {isLoading ? (
        <div className="flex flex-col gap-3" aria-busy>
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : !isError && days.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line py-10 text-center text-sm text-label-secondary">
          No orientations or road tests in this window.
        </p>
      ) : (
        <ScheduleAgenda days={days} scopeKey={scopeKey} />
      )}

      {hasNextPage ? (
        <div className="flex justify-center">
          <Button
            variant="outline"
            className="h-9 rounded-[10px] shadow-none"
            onClick={() => void fetchNextPage()}
            disabled={isFetchingNextPage}
          >
            {isFetchingNextPage ? <Spinner className="size-4" /> : null}
            Load more
          </Button>
        </div>
      ) : null}
    </div>
  );
}
