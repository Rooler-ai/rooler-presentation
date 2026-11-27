"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { breadcrumb, httpStatusOf, logger } from "@/shared/lib";
import { showApiErrorToast, showErrorToast } from "@/shared/ui/toast-helpers";
import { useGrossBoardStore } from "@/entities/gross-board";
import { useScopeKey, useTargetCompanyUuid } from "@/shared/tenancy";
import {
  EventPopover,
  useCalendarEventInteractions,
  type CalendarEvent,
} from "@/features/calendar";
import { grossBoardApi } from "@/features/gross-board/api/gross-board";
import { liveBoardKeys } from "@/features/live-board";
import { toGrossBoardCreateRequest } from "@/widgets/calendar";

type Interactions = ReturnType<typeof useCalendarEventInteractions>;

interface LiveBoardWeekContextValue {
  onEventSelect: Interactions["onEventSelect"];
  onEventCreate: Interactions["onEventCreate"];
  onDraftCreate: Interactions["onDraftCreate"];
  onEventTypeCreate: Interactions["onEventTypeCreate"];
  onOpenLoad?: (loadId: string) => void;
  /**
   * Each week cell records the dispatcher (a person) its driver's row is
   * filed under; a new draft or event is created under it. A row run by a
   * team has none (`""`), and creating there fails the way it does on the
   * calendar.
   */
  setRowDispatcher: (driverId: string, dispatcherUuid: string) => void;
}

const LiveBoardWeekContext = createContext<LiveBoardWeekContextValue | null>(null);

export function useLiveBoardWeek(): LiveBoardWeekContextValue {
  const value = useContext(LiveBoardWeekContext);
  if (!value) throw new Error("LiveBoardWeekCell must be rendered inside <LiveBoardWeekProvider>");
  return value;
}

/** Mutations whose success changes what a week card shows (notes are not in the board's realtime). */
const NOTES_MUTATION_SCOPE = "calendar-notes";

interface LiveBoardWeekProviderProps {
  children: ReactNode;
  onOpenLoad?: (loadId: string) => void;
}

/**
 * The Live Board's week column, board-wide: one event popover for every row
 * (as on the calendar — a click on a card edits it, a click on an empty day
 * starts a new event), the drafts and typed events created from a day's "+"
 * menu, and a board refetch after each of them. Event edits send no realtime
 * update, so the refetch is how the cards learn about them.
 */
export function LiveBoardWeekProvider({ children, onOpenLoad }: LiveBoardWeekProviderProps) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const dispatcherByDriver = useRef<Record<string, string>>({}).current;

  // The week's Totals measure against the company's gross / rate targets —
  // the calendar's settings, loaded the way the calendar loads them.
  // Kept per company: the page's one company; several with none chosen → no
  // targets, and the Reach / Balance cells show "—" (`useWeekTargets`).
  const fetchSettings = useGrossBoardStore((s) => s.fetchSettings);
  const settingsCompanyUuid = useTargetCompanyUuid();
  useEffect(() => {
    // Best-effort: without settings the Reach column uses the calendar's
    // defaults; the request failure is already reported by the interceptor.
    fetchSettings(settingsCompanyUuid).catch((error) =>
      breadcrumb(
        "live-board",
        "gross-board settings unavailable — default targets shown",
        { status: httpStatusOf(error) },
        "warning",
      ),
    );
  }, [fetchSettings, settingsCompanyUuid]);

  // Only the board's lists — its stats and load-stop lookups are unaffected.
  const refreshBoard = useCallback(() => {
    queryClient
      .invalidateQueries({ queryKey: [...liveBoardKeys.all(scopeKey), "infinite"] })
      .catch((error) => logger.captureException(error, { source: "live-board/week/invalidate" }));
  }, [queryClient, scopeKey]);

  const createEvent = useMutation({
    mutationKey: ["live-board-week", "create"],
    mutationFn: grossBoardApi.createGrossBoardEvent,
    onSuccess: refreshBoard,
  });

  // Loads come from the backend; a day's "+" and the new-event popover only
  // make drafts and typed events (Home, Vacation …) — the calendar's rule.
  const handleEventAdd = (event: CalendarEvent) => {
    if (event.objectType !== "draft" && event.objectType !== "event") return;
    const dispatcherUuid = event.driverId ? dispatcherByDriver[event.driverId] : undefined;
    if (!dispatcherUuid) {
      logger.captureMessage("live board: event create skipped — driver has no dispatcher", {
        driverId: event.driverId,
        objectType: event.objectType,
      });
      showErrorToast("Could not create the event: this driver has no dispatcher assigned.");
      return;
    }
    createEvent.mutate(toGrossBoardCreateRequest(event, dispatcherUuid), {
      onError: (error) => showApiErrorToast(error, "Could not create the event."),
    });
  };

  // The popover saved / deleted through the API itself; these only refresh.
  const interactions = useCalendarEventInteractions({
    events: [],
    driverDispatcherMap: dispatcherByDriver,
    onEventAdd: handleEventAdd,
    onEventUpdate: refreshBoard,
    onEventDelete: refreshBoard,
  });

  // A note added, edited or removed on a card — the board's copy of the
  // card's notes is stale until it refetches.
  useEffect(
    () =>
      queryClient.getMutationCache().subscribe((event) => {
        if (event.type !== "updated" || event.action.type !== "success") return;
        if (event.mutation.options.mutationKey?.[0] !== NOTES_MUTATION_SCOPE) return;
        refreshBoard();
      }),
    [queryClient, refreshBoard],
  );

  /* Stable handlers over the latest interactions: the cells read this
     context, and the popover opening or closing must not re-render every
     row's week. */
  const latest = useRef(interactions);
  useEffect(() => {
    latest.current = interactions;
  });
  const value = useMemo<LiveBoardWeekContextValue>(
    () => ({
      onEventSelect: (...args) => latest.current.onEventSelect(...args),
      onEventCreate: (...args) => latest.current.onEventCreate(...args),
      onDraftCreate: (...args) => latest.current.onDraftCreate(...args),
      onEventTypeCreate: (...args) => latest.current.onEventTypeCreate(...args),
      onOpenLoad,
      // `""` (a team's row) reads as "no dispatcher" wherever the map is checked.
      setRowDispatcher: (driverId, dispatcherUuid) => {
        dispatcherByDriver[driverId] = dispatcherUuid;
      },
    }),
    [onOpenLoad, dispatcherByDriver],
  );

  // No `CalendarDndProvider`: the board's cards don't drag (see `LiveBoardWeekCell`).
  return (
    <>
      <LiveBoardWeekContext.Provider value={value}>{children}</LiveBoardWeekContext.Provider>
      <EventPopover {...interactions.popover} />
    </>
  );
}
