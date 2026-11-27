"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { parseISO } from "date-fns";

import { useGrossBoardStore } from "@/entities/gross-board";
import { SpreadsheetWeekView } from "@/features/calendar";
import { EXPORT_TABLE_KEYS, useTableExport } from "@/features/data-export";
import { useDispatcherPeriod } from "@/features/dispatchers";
import { transformGroups } from "@/widgets/calendar";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import { breadcrumb, httpStatusOf } from "@/shared/lib";
import { useTargetCompanyUuid } from "@/shared/tenancy";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconDownload01, IconSearchLg } from "@/shared/ui/icons";
import { QueryFilterError } from "@/shared/ui/query-filters";

import { useDispatcherBoardQuery } from "../hooks/use-dispatcher-board-query";
import { defaultWeek, monthWeeks, weekOf } from "../lib/month-weeks";

/**
 * "Dispatcher Gross" section of the dispatcher detail page (Figma 3579:64966):
 * the gross board — driver rows × day columns — scoped to this dispatcher.
 *
 * It renders the same `SpreadsheetWeekView` as Dispatch → Calendar's
 * Alternative Calendar, but read-only: this page is a report, so no cell
 * creates or edits an event. The board shows one week at a time, and the
 * page's month picker turns into the list of that month's weeks. The download
 * button (the frame's) exports the shown range through the `gross_board`
 * export key (BAC-429) — the dispatcher and the dates as the export's
 * `query.params`.
 */
export function DispatcherGrossSection({ dispatcherUuid }: { dispatcherUuid: string }) {
  const { period } = useDispatcherPeriod();
  const { onOpenLoad, onOpenDriver, onOpenTruck, onOpenTrailer } = useEntityDetailUrlOpeners();

  const weeks = useMemo(() => monthWeeks(period.start, period.end), [period.start, period.end]);
  const [weekValue, setWeekValue] = useState(() => defaultWeek(weeks)?.value ?? period.start);

  // A new month brings a new set of weeks; the old selection belongs to none of
  // them, so the section opens on the month's default week again.
  const monthRef = useRef(period.month);
  useEffect(() => {
    if (monthRef.current === period.month) return;
    monthRef.current = period.month;
    setWeekValue(defaultWeek(monthWeeks(period.start, period.end))?.value ?? period.start);
  }, [period.month, period.start, period.end]);

  const week = weeks.find((w) => w.value === weekValue) ?? weeks[0];

  /* Load-number search. Debounced so typing doesn't refetch per keystroke; the
     backend matches partially. While a query is active the range widens to the
     whole month — a load lives in whatever week it was dispatched — and the
     week selector follows the match below. */
  const [searchInput, setSearchInput] = useState("");
  const loadNumber = useDebouncedValue(searchInput.trim(), 350);
  const isSearchMode = loadNumber.length > 0;

  const range = {
    start: isSearchMode ? period.start : (week?.start ?? period.start),
    end: isSearchMode ? period.end : (week?.end ?? period.end),
  };
  const { data, isLoading, isError, error, refetch, isFetching } = useDispatcherBoardQuery({
    dispatcherUuid,
    ...range,
    loadNumber: isSearchMode ? loadNumber : undefined,
  });

  // The export dialog over the `gross_board` key; the shown range rides as the board's own params.
  const { onExportAll, isExportDisabled } = useTableExport(EXPORT_TABLE_KEYS.gross_board);
  const exportBoard = () =>
    onExportAll(undefined, {
      params: { dispatcher_uuid: [dispatcherUuid], start_date: range.start, end_date: range.end },
    });

  const { drivers, events } = useMemo(() => transformGroups(data?.items ?? []), [data?.items]);

  /* The targets behind "Plan Reach" live in the gross-board settings, which the
     view reads from the store — without this it silently falls back to the
     defaults instead of the company's own numbers. They are kept per company:
     the selection's one company, or none (the defaults) while several are
     selected and nothing names one. */
  const settingsCompanyUuid = useTargetCompanyUuid();
  const fetchSettings = useGrossBoardStore((s) => s.fetchSettings);
  useEffect(() => {
    fetchSettings(settingsCompanyUuid).catch((err: unknown) =>
      breadcrumb(
        "dispatcher-gross",
        "gross-board settings unavailable — targets not shown",
        { status: httpStatusOf(err) },
        "warning",
      ),
    );
  }, [fetchSettings, settingsCompanyUuid]);

  /* A match from another week would otherwise render pinned to the first
     column under a header naming a different day: the selector moves to the
     week the earliest match belongs to, so headers and cells agree. */
  const matchWeek = useMemo(() => {
    if (!isSearchMode || events.length === 0) return null;
    const earliest = events.reduce(
      (min, event) => (event.start < min ? event.start : min),
      events[0]!.start,
    );
    return weekOf(earliest).value;
  }, [isSearchMode, events]);

  /* Once per query and result — not whenever the selection differs from the
     match, which would snap the selector back the moment the user moved it
     while a search was still active. */
  const jumpedTo = useRef<string | null>(null);
  useEffect(() => {
    if (!matchWeek) {
      jumpedTo.current = null;
      return;
    }
    const token = `${loadNumber}:${matchWeek}`;
    if (jumpedTo.current === token) return;
    jumpedTo.current = token;
    setWeekValue(matchWeek);
  }, [matchWeek, loadNumber]);

  return (
    <section className="flex h-[560px] min-h-0 flex-col gap-3 border-t border-line bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg/6 font-semibold text-label">Dispatcher Gross</h2>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <IconSearchLg className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-label-tertiary" />
            <Input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search load #"
              aria-label="Search by load number"
              className="h-9 w-[220px] pl-9"
            />
          </div>

          <Select value={week?.value ?? ""} onValueChange={setWeekValue}>
            <SelectTrigger className="h-9 w-[190px] rounded-[10px]" aria-label="Board week">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {weeks.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Figma 3579:64966's download glyph: the shown week (or the searched month) as a file. */}
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-9 rounded-[10px] border-line shadow-none"
            aria-label="Export the board"
            title="Export the board"
            disabled={isExportDisabled}
            onClick={exportBoard}
          >
            <IconDownload01 className="size-4" aria-hidden />
          </Button>
        </div>
      </div>

      {/* A failed fetch would otherwise read as "no drivers this week". */}
      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load the gross board."
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />

      <div className="relative min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
        <div className="h-full min-w-[1200px]">
          <SpreadsheetWeekView
            currentDate={week ? parseISO(week.value) : parseISO(period.start)}
            events={events}
            drivers={drivers}
            isLoading={isLoading}
            /* Report mode: no cell offers an add-a-load form and no bar opens
               the event popover — this page cannot write. The two handlers
               below are still required props on the shared view. */
            readOnly
            onEventSelect={() => {}}
            onEventCreate={() => {}}
            onOpenLoad={onOpenLoad}
            onOpenDriver={onOpenDriver}
            onOpenTruck={onOpenTruck}
            onOpenTrailer={onOpenTrailer}
            /* No `isSearchMode`: the spreadsheet view declares the prop but
               never reads it, so a match outside the shown week would be
               invisible either way — the jump above is what puts it on
               screen. */
          />
        </div>
      </div>
    </section>
  );
}
