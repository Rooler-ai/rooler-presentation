"use client";

import { useMemo, useState } from "react";

import { useDebouncedValue } from "@/shared/hooks";
import { ReportingBoundary } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconDownload01 } from "@/shared/ui/icons";
import { SectionPageHeader } from "@/shared/ui/section-page";

import { useDownloadViolationsCsv } from "../hooks/use-violation-actions";
import { useViolationsSummaryQuery } from "../hooks/use-violations-queries";
import { showsHazmat } from "../lib/violation-board";
import { calendarFor, type ViolationCalendar } from "../lib/violation-calendar";
import type {
  ViolationBasicFilter,
  ViolationTableFilters,
  ViolationUnitKind,
  ViolationView,
} from "../model/types";
import { BasicFilterCards } from "./basic-filter-cards";
import { PointsByMonthChart, PointsByMonthChartSkeleton } from "./points-by-month-chart";
import { ViolationsCalendarControl } from "./violations-calendar-control";
import { ViolationsTableCard } from "./violations-table-card";
import { ViolationWarnings } from "./violation-warnings";
import { WherePointsCard } from "./where-points-card";
import { SafetySummaryCardSkeleton } from "@/entities/safety";

/**
 * Safety › Violations (handoff 02, Figma 6002:73568; plan
 * docs/tasks/violations-redesign.md): the 54px title header with the Month /
 * Year calendar ("‹ 2026 May ›", 6012:85464) and Download CSV, then white
 * panels 4px apart on the secondary background, as the Claims board: the BASIC
 * cards, the chart of the calendar's year beside where the points come from,
 * and the table, which takes the rest of the page and scrolls inside (on a
 * short screen it keeps a floor and the page scrolls). The calendar drives
 * everything (`date_from` / `date_to`, BAC-484 / 485); the BASIC cards, the
 * unit select and the search filter the table only. The route supplies the
 * edge-to-edge wrapper.
 */
export function ViolationsBoard() {
  const today = useMemo(() => new Date(), []);

  const [calendar, setCalendar] = useState<ViolationCalendar>(() => calendarFor(today));
  // The chart draws the calendar's year; a chosen month stays in colour.
  const chartFocus = {
    year: calendar.year,
    month: calendar.unit === "month" ? calendar.month : null,
  };
  const [view, setView] = useState<ViolationView>("code");
  const [basic, setBasic] = useState<ViolationBasicFilter | null>(null);
  const [unitKind, setUnitKind] = useState<ViolationUnitKind | null>(null);
  const [searchText, setSearchText] = useState("");
  const search = useDebouncedValue(searchText, 300);

  const filters = useMemo<ViolationTableFilters>(
    () => ({ calendar, basic, unitKind, search: search.trim() }),
    [calendar, basic, unitKind, search],
  );
  const summary = useViolationsSummaryQuery(calendar);
  const csv = useDownloadViolationsCsv();
  const withHazmat = showsHazmat(summary.data);

  return (
    <>
      <SectionPageHeader
        title="Violations"
        actions={
          <>
            <ViolationsCalendarControl calendar={calendar} onChange={setCalendar} today={today} />
            <Button
              variant="outline"
              className="h-9 rounded-xl border-line shadow-none"
              disabled={csv.isPending}
              onClick={() => csv.mutate(filters)}
            >
              <IconDownload01 aria-hidden className="size-4" />
              Download CSV
            </Button>
          </>
        }
      />

      <ReportingBoundary name="safety-violations-warnings" variant="compact">
        <ViolationWarnings
          onShowCode={(code) => {
            setView("none");
            setSearchText(code);
          }}
        />
      </ReportingBoundary>

      <div className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary pt-1">
        <div className="shrink-0 bg-surface p-3">
          {summary.isPending ? (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-2">
              {Array.from({ length: 6 }, (_, i) => (
                <SafetySummaryCardSkeleton key={i} size="lg" />
              ))}
            </div>
          ) : summary.isError && !summary.data ? (
            <CompactErrorFallback
              message="Couldn't load the violation summary."
              onRetry={() => void summary.refetch()}
            />
          ) : summary.data ? (
            <BasicFilterCards
              summary={summary.data}
              withHazmat={withHazmat}
              selected={basic}
              onSelect={setBasic}
            />
          ) : null}
        </div>

        <div className="flex shrink-0 flex-col gap-1 xl:flex-row">
          <div className="min-w-0 flex-1 bg-surface p-3">
            <ReportingBoundary name="safety-violations-chart" variant="compact">
              {summary.data ? (
                <PointsByMonthChart summary={summary.data} focus={chartFocus} />
              ) : summary.isPending ? (
                <PointsByMonthChartSkeleton />
              ) : null}
            </ReportingBoundary>
          </div>
          <div className="min-w-0 bg-surface p-3 xl:w-[360px] xl:shrink-0">
            <ReportingBoundary name="safety-violations-points" variant="compact">
              <WherePointsCard summary={summary.data} isLoading={summary.isPending} />
            </ReportingBoundary>
          </div>
        </div>

        {/* The rest of the page; `autoHeight` keeps a short list to its rows. */}
        <div className="flex min-h-[420px] flex-1 flex-col bg-surface px-3 pb-3">
          <ReportingBoundary name="safety-violations-table" variant="compact">
            <ViolationsTableCard
              view={view}
              onViewChange={setView}
              filters={filters}
              searchText={searchText}
              onSearchTextChange={setSearchText}
              onUnitKindChange={setUnitKind}
              onClearBasic={() => setBasic(null)}
              withHazmat={withHazmat}
              today={today}
            />
          </ReportingBoundary>
        </div>
      </div>
    </>
  );
}
