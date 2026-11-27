"use client";

import { useState, useMemo, useEffect } from "react";
import { addWeeks, subWeeks, startOfWeek, endOfWeek, format, isSameWeek, parseISO } from "date-fns";
import { useCalendarContext } from "@/widgets/calendar/model/calendar-context";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  SearchField,
  WeekRangePicker,
  toolbarIconButtonClass,
  useShowCompanyColumn,
} from "@/shared/ui";
import { IconDownload01, IconSettings03 } from "@/shared/ui/icons";
import { TableViewToggle, useTableViewFlag } from "@/shared/ui/table-view-toggle";
import { useDebouncedValue } from "@/shared/hooks";
import { useShallow } from "zustand/react/shallow";
import { breadcrumb, httpStatusOf, logger } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { useScopeKey, useTargetCompanyUuid } from "@/shared/tenancy";
import { QueryFilterError } from "@/shared/ui/query-filters";
import { showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";
import { useGrossBoardStore } from "@/entities/gross-board";
import { grossBoardApi } from "@/features/gross-board/api/gross-board";

import {
  EventCalendar,
  buildWeekSheetModel,
  downloadWeekSheet,
  getWeekDays,
  useWeekTargets,
  type CalendarEvent,
  type Driver,
} from "@/features/calendar";

import { toGrossBoardCreateRequest, transformGroups } from "../lib/transform-gross-board";
import { GrossBoardQuickFilters } from "./gross-board-quick-filters";
import { CalendarStatsBar } from "./calendar-stats-bar";

// Store key for the persisted Alternative Calendar toggle (table-layout store).
const CALENDAR_VIEW_ID = "dispatch-calendar";

/** The export stopped before the file was written; `message` is for the user. */
class ExportPagesError extends Error {}

const BOARD_CHANGED_MESSAGE = "The board changed while exporting — try again.";

type GrossBoardFilters = NonNullable<
  ReturnType<typeof useGrossBoardStore.getState>["currentFilters"]
>;

/**
 * The board the export started from. `fetchGrossBoard` writes a fresh
 * `currentFilters` object on every fetch (a week, filter or company change), so
 * its identity says whether the store still holds that board.
 */
function snapshotGrossBoardFilters(): GrossBoardFilters {
  const { currentFilters } = useGrossBoardStore.getState();
  if (!currentFilters) throw new ExportPagesError("The board has not loaded yet.");
  return currentFilters;
}

function assertGrossBoardUnchanged(filters: GrossBoardFilters): void {
  if (useGrossBoardStore.getState().currentFilters !== filters) {
    throw new ExportPagesError(BOARD_CHANGED_MESSAGE);
  }
}

/**
 * Pull every remaining page of the board into the store, so the export holds
 * the whole week and not just the rows scrolled into view. `loadMoreGrossBoard`
 * swallows its own failure (it reports it and sets `error`), so a page that
 * does not advance `page` is the stop signal. Only the export button is off
 * while this runs — the week picker and the filters stay live, so a refetch
 * under the loop (which would page the new board and merge pages of the old
 * one into it) cancels the export instead of mixing two boards into one file.
 */
async function loadEveryGrossBoardPage(filters: GrossBoardFilters): Promise<void> {
  const { getState } = useGrossBoardStore;
  while (getState().hasNext) {
    const before = getState().page;
    await getState().loadMoreGrossBoard();
    assertGrossBoardUnchanged(filters);
    if (getState().page === before) {
      throw new ExportPagesError(
        getState().error ?? "Could not load every driver — the export was cancelled.",
      );
    }
  }
}

export function BigCalendar() {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const { isColorVisible, currentDate, setCurrentDate } = useCalendarContext();

  // Detail sheets are the shared <EntityDetailPanels /> mounted on the page —
  // these openers just set the corresponding URL query params.
  const { onOpenDriver, onOpenTruck, onOpenTrailer, onOpenLoad } = useEntityDetailUrlOpeners();

  // Store dispatcher UUID mapping (driver.id -> dispatcher.uuid)
  const [driverDispatcherMap, setDriverDispatcherMap] = useState<Record<string, string>>({});

  // Driver filter state (selection UI lives in GrossBoardQuickFilters)
  const [selectedDriverUuids, setSelectedDriverUuids] = useState<string[]>([]);

  /* Load-number search. Debounced so typing doesn't refetch per keystroke; the
     backend matches partially (`load_number` on /gross-boards). While a query
     is active the week range is dropped — a load lives in whatever week it was
     dispatched, and `isSearchMode` below makes the calendar render matches
     from outside the visible week instead of hiding them. */
  const [searchInput, setSearchInput] = useState("");
  const loadNumberQuery = useDebouncedValue(searchInput.trim(), 350);
  const isSearchMode = loadNumberQuery.length > 0;

  // Gross Board store — grouped useShallow selectors (data vs actions) so the
  // widget only re-renders when the fields it reads actually change.
  const { dispatcherGroups, isLoading, isLoadingMore, hasNext, boardError, boardWeekStart } =
    useGrossBoardStore(
      useShallow((s) => ({
        dispatcherGroups: s.dispatcherGroups,
        isLoading: s.isLoading,
        isLoadingMore: s.isLoadingMore,
        hasNext: s.hasNext,
        boardError: s.error,
        boardWeekStart: s.currentFilters?.start_date,
      })),
    );
  // Bumped by the error banner's Retry — re-runs the fetch effect with the same inputs.
  const [retryToken, setRetryToken] = useState(0);
  const {
    fetchGrossBoard,
    loadMoreGrossBoard,
    addEvent: addEventToStore,
    updateEvent: updateEventInStore,
    removeEvent: removeEventFromStore,
    fetchSettings,
  } = useGrossBoardStore(
    useShallow((s) => ({
      fetchGrossBoard: s.fetchGrossBoard,
      loadMoreGrossBoard: s.loadMoreGrossBoard,
      addEvent: s.addEvent,
      updateEvent: s.updateEvent,
      removeEvent: s.removeEvent,
      fetchSettings: s.fetchSettings,
    })),
  );

  // Alternative (spreadsheet-style) calendar toggle — persisted like Live Board's
  // Spreadsheet toggle, reusing the same table-layout store + localStorage key.
  // The switch itself is the TableViewToggle row inside the settings menu.
  const { enabled: alternativeCalendar } = useTableViewFlag(CALENDAR_VIEW_ID, "spreadsheet");

  // "Export to Excel" of the Alternative Calendar: the same targets and company
  // rule the spreadsheet view renders with, so the file matches the screen.
  const weekTargets = useWeekTargets();
  const showCompany = useShowCompanyColumn();
  const [exporting, setExporting] = useState(false);
  // The store holds the week the picker shows. Not so in the render between a
  // week change and its fetch (isLoading is still false there) and after a
  // failed fetch (the store keeps the old week): exporting then would write the
  // previous week's rows under the newly picked week.
  const shownWeekStart = format(startOfWeek(currentDate, { weekStartsOn: 1 }), "yyyy-MM-dd");
  const boardIsShownWeek = boardWeekStart === shownWeekStart;

  // Gross / rpm targets are kept per company: the page's one company (or the
  // `?target_company=` hint); under several with none chosen, no targets.
  const settingsCompanyUuid = useTargetCompanyUuid();

  // Fetch settings on mount and per company (gross/rpm targets used by the calendar views)
  useEffect(() => {
    // Best-effort enrichment: without settings the views simply show no targets, and the
    // request failure itself is already reported by the interceptor — trail only.
    fetchSettings(settingsCompanyUuid).catch((error) =>
      breadcrumb(
        "calendar",
        "gross-board settings unavailable — targets not shown",
        { status: httpStatusOf(error) },
        "warning",
      ),
    );
  }, [fetchSettings, settingsCompanyUuid]);

  // The board is the selected companies' (the interceptor's `X-Company-IDs` comes
  // from the URL) — the store is not a TanStack cache, so a `?company=` change
  // has to re-run the fetch itself.
  const scopeKey = useScopeKey();

  // Fetch the Gross Board for the visible week whenever it, the driver filter,
  // the company selection or a Retry changes.
  useEffect(() => {
    const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 });
    fetchGrossBoard({
      // Searching by load number spans every week, so the range goes; the
      // week bounds come back the moment the query is cleared.
      ...(!isSearchMode && {
        start_date: format(weekStart, "yyyy-MM-dd"),
        end_date: format(weekEnd, "yyyy-MM-dd"),
      }),
      ...(isSearchMode && { load_number: loadNumberQuery }),
      ...(selectedDriverUuids.length > 0 && { driver_uuid: selectedDriverUuids }),
    }).catch((error: unknown) =>
      // The store has already reported the failure and holds the message in `error`
      // (rendered by the banner below); the catch only keeps the rejection handled (F093).
      breadcrumb(
        "calendar",
        "board fetch failed — error banner shown",
        { status: httpStatusOf(error) },
        "warning",
      ),
    );
  }, [
    currentDate,
    fetchGrossBoard,
    selectedDriverUuids,
    retryToken,
    isSearchMode,
    loadNumberQuery,
    scopeKey,
  ]);

  // Transform store data (current week) to component format.
  useEffect(() => {
    const { drivers, events, dispatcherMap } = transformGroups(dispatcherGroups);
    setDriverDispatcherMap(dispatcherMap);
    setDrivers(drivers);
    setEvents(events);
  }, [dispatcherGroups]);

  const handlePrevious = () => {
    const newDate = subWeeks(currentDate, 1);
    setCurrentDate(newDate);
  };

  const handleNext = () => {
    const newDate = addWeeks(currentDate, 1);
    setCurrentDate(newDate);
  };

  // Filter events based on visible colors
  const visibleEvents = useMemo(() => {
    return events.filter((event) => isColorVisible(event.color));
  }, [events, isColorVisible]);

  /* While searching, the (disabled) week picker turns into a label for the
     week the match actually lives in — the earliest one when a partial query
     hits several loads. No results / still loading keeps the current week. */
  const searchResultDate = useMemo(() => {
    if (!isSearchMode || events.length === 0) return null;
    return events.reduce((min, event) => (event.start < min ? event.start : min), events[0]!.start);
  }, [isSearchMode, events]);

  /* …and the grid follows: without this the day headers keep showing the week
     the user was on, while the found load renders pinned to the first column —
     a cell labelled with one date holding a load from another. Navigating for
     real keeps headers, cells and the picker telling the same story; the
     effect settles because the next run lands in the same week. */
  useEffect(() => {
    if (searchResultDate && !isSameWeek(searchResultDate, currentDate, { weekStartsOn: 1 })) {
      setCurrentDate(searchResultDate);
    }
  }, [searchResultDate, currentDate, setCurrentDate]);

  const handleEventAdd = async (event: CalendarEvent) => {
    try {
      // Only handle draft and event types through API (loads come from backend)
      if (event.objectType === "draft" || event.objectType === "event") {
        const dispatcherUuid = event.driverId ? driverDispatcherMap[event.driverId] : undefined;

        if (!dispatcherUuid) {
          // The board row has no dispatcher mapping — the event cannot be created and the
          // user's edit is lost, so say so; the message event flags the data gap.
          logger.captureMessage("calendar: event create skipped — driver has no dispatcher", {
            driverId: event.driverId,
            objectType: event.objectType,
          });
          showErrorToast("Could not create the event: this driver has no dispatcher assigned.");
          return;
        }

        const createdEvent = await grossBoardApi.createGrossBoardEvent(
          toGrossBoardCreateRequest(event, dispatcherUuid),
        );

        // Add the created event to the store instead of refreshing
        addEventToStore(createdEvent);
      } else {
        // For other types, just add to local state
        setEvents((prevEvents) => [...prevEvents, event]);
      }
    } catch (error) {
      // Raw apiClient call (no MutationCache): this is the only report for a 400 or a
      // local throw, a no-op for what the interceptor already reported (F093).
      logger.captureException(error, { source: "calendar/event-create" });
      showApiErrorToast(error, "Could not create the event.");
    }
  };

  const handleEventUpdate = (updatedEvent: CalendarEvent) => {
    // Update local state for immediate UI feedback
    setEvents((prevEvents) =>
      prevEvents.map((event) => (event.id === updatedEvent.id ? updatedEvent : event)),
    );
    // Also update the store so the transform effect doesn't overwrite with stale data
    if (updatedEvent.id) {
      updateEventInStore(updatedEvent.id, {
        title: updatedEvent.title,
        description: updatedEvent.description || undefined,
        color: updatedEvent.color,
        start_date: format(new Date(updatedEvent.start), "yyyy-MM-dd"),
        end_date: format(new Date(updatedEvent.end), "yyyy-MM-dd"),
        rate: updatedEvent.revenue ?? undefined,
        miles: updatedEvent.miles ?? undefined,
        meta: updatedEvent.meta,
      });
    }
  };

  /* The whole week as an .xlsx that opens in Google Sheets looking like the
     grid: every page of the board is loaded first (the view loads them on
     scroll, the file cannot), then the model is built from the store's groups
     through the same transform and colour filter the view's rows go through. */
  const handleExportWeekSheet = async () => {
    setExporting(true);
    try {
      const filters = snapshotGrossBoardFilters();
      if (filters.start_date !== shownWeekStart) {
        throw new ExportPagesError("The board is still loading — try again.");
      }
      await loadEveryGrossBoardPage(filters);
      assertGrossBoardUnchanged(filters);
      const board = transformGroups(useGrossBoardStore.getState().dispatcherGroups);
      const model = buildWeekSheetModel({
        // The week of the rows actually exported — the store's own `start_date`
        // (a Monday), not the click-time `currentDate`, so the header labels and
        // the filename can never name a different week than the rows.
        days: getWeekDays(filters.start_date ? parseISO(filters.start_date) : currentDate),
        drivers: board.drivers,
        events: board.events.filter((event) => isColorVisible(event.color)),
        targets: weekTargets,
        showCompany,
        today: new Date(),
      });
      const filename = await downloadWeekSheet(model);
      showSuccessToast(`Downloaded ${filename}`);
    } catch (error) {
      if (error instanceof ExportPagesError) {
        // A failed page was reported by the store itself; a board change or a page
        // that did not advance is reported nowhere else, so leave the trail here.
        breadcrumb(
          "calendar",
          "export cancelled",
          { reason: error.message, page: useGrossBoardStore.getState().page },
          "warning",
        );
        showErrorToast(error.message);
      } else {
        logger.captureException(error, { source: "calendar/export-week-sheet" });
        showApiErrorToast(error, "Could not export the calendar.");
      }
    } finally {
      setExporting(false);
    }
  };

  const handleEventDelete = (eventId: string) => {
    // Remove from local state for immediate UI feedback
    setEvents((prevEvents) => prevEvents.filter((event) => event.id !== eventId));
    // Remove from store so it doesn't reappear on next render
    removeEventFromStore(eventId);
  };

  return (
    // Sized by the page's flex column rather than a viewport calculation: the
    // grid below takes whatever is left, so it neither overflows nor leaves a
    // strip of dead space when the page chrome changes height.
    <div className="flex min-h-0 flex-1 flex-col">
      {/* The design-refresh toolbar (Figma 4984:78936): a 60px row of 36px
          controls — the week's Total Revenue / Miles / RPM chips on the left;
          search, week picker, the Dispatcher (People / Teams inside) and Driver
          quick filters and the settings gear on the right. */}
      <div className="flex min-h-[60px] shrink-0 flex-wrap items-center gap-2 py-3">
        <CalendarStatsBar currentDate={currentDate} />

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <SearchField
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Search load #"
            aria-label="Search by load number"
            className="w-[240px]"
          />

          <WeekRangePicker
            variant="bordered"
            date={searchResultDate ?? currentDate}
            onDateChange={setCurrentDate}
            onPrevious={handlePrevious}
            onNext={handleNext}
            // Search spans every week, so navigating one would be a lie; the
            // greyed picker instead names the week the found load belongs to.
            disabled={isSearchMode}
          />

          <GrossBoardQuickFilters
            selectedDriverUuids={selectedDriverUuids}
            onSelectedDriverUuidsChange={setSelectedDriverUuids}
          />

          {/* Export to Excel — the week as the Alternative Calendar's grid, from
              either view (the file is the same). Off while the board is loading
              or paging, while the store holds another week than the picker shows,
              while a file is being written, and in search mode, which has no week
              bounds (the same rule that greys the week picker). */}
          <Button
            type="button"
            variant="outline"
            size="icon"
            className={toolbarIconButtonClass}
            title="Export to Excel"
            aria-label="Export to Excel"
            disabled={isLoading || isLoadingMore || exporting || isSearchMode || !boardIsShownWeek}
            onClick={handleExportWeekSheet}
          >
            {exporting ? (
              <Spinner className="size-4" />
            ) : (
              <IconDownload01 className="size-4" aria-hidden="true" />
            )}
          </Button>

          {/* Same gear + menu as a DataGridTable's Table Settings, holding the one
              board setting: the Alternative (spreadsheet-style) calendar. */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className={toolbarIconButtonClass}
                title="Board settings"
                aria-label="Board settings"
              >
                <IconSettings03 className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[272px] p-1.5">
              <TableViewToggle
                viewKey={CALENDAR_VIEW_ID}
                flag="spreadsheet"
                label="Alternative Calendar"
                id="alternative-calendar"
              />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* A failed board fetch would otherwise read as "no drivers this week" (F093). */}
      <div className="mb-2 shrink-0 empty:hidden">
        <QueryFilterError
          isError={Boolean(boardError)}
          error={boardError}
          fallback="Failed to load the calendar."
          onRetry={() => setRetryToken((n) => n + 1)}
          isRetrying={isLoading}
        />
      </div>

      {/* The default view scrolls its day columns itself, between pinned Drivers
          and Totals; the Alternative Calendar needs the board-wide scroller. */}
      <div className="relative min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
        <div className={cn("h-full", alternativeCalendar && "min-w-[1200px]")}>
          <EventCalendar
            events={visibleEvents}
            drivers={drivers}
            isLoading={isLoading}
            onEventAdd={handleEventAdd}
            onEventUpdate={handleEventUpdate}
            onEventDelete={handleEventDelete}
            showNavigation={false}
            driverDispatcherMap={driverDispatcherMap}
            hasMore={hasNext}
            isLoadingMore={isLoadingMore}
            onLoadMore={loadMoreGrossBoard}
            onOpenLoad={onOpenLoad}
            onOpenDriver={onOpenDriver}
            onOpenTruck={onOpenTruck}
            onOpenTrailer={onOpenTrailer}
            isSearchMode={isSearchMode}
            variant={alternativeCalendar ? "spreadsheet" : "default"}
          />
        </div>
      </div>
    </div>
  );
}
