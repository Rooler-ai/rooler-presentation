import {
  areIntervalsOverlapping,
  eachDayOfInterval,
  endOfDay,
  endOfWeek,
  isSameDay,
  startOfDay,
  startOfWeek,
} from "date-fns";

import type { CalendarEvent, Driver } from "../model/types";

/** Monday-based days of the week containing `currentDate`. */
export function getWeekDays(currentDate: Date): Date[] {
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 });
  return eachDayOfInterval({ start: weekStart, end: weekEnd });
}

/**
 * The key everything per-row hangs off. A row is a driver under ONE dispatcher,
 * so `rowId` is the identity; `id` is the fallback for drivers built outside
 * `transformGroups`, where one driver is one row.
 */
export const driverRowKey = (driver: Pick<Driver, "id" | "rowId">): string =>
  driver.rowId ?? driver.id;

/**
 * Group events by ROW, not by driver. Events without a matching row are
 * dropped; with `fallbackToFirstDriver`, driverless events go to the first row
 * (WeekView behavior) instead of being dropped (SpreadsheetWeekView behavior).
 *
 * An event that carries no `rowId` — an optimistic insert made in the UI — is
 * placed on its driver's FIRST row. Which row it truly belongs to is unknowable
 * from the event alone, and the alternative is dropping it.
 */
export function groupEventsByDriver(
  events: CalendarEvent[],
  drivers: Driver[],
  fallbackToFirstDriver = false,
): Record<string, CalendarEvent[]> {
  const result: Record<string, CalendarEvent[]> = {};
  const firstRowOfDriver = new Map<string, string>();

  drivers.forEach((driver) => {
    const key = driverRowKey(driver);
    result[key] = [];
    if (!firstRowOfDriver.has(driver.id)) firstRowOfDriver.set(driver.id, key);
  });

  events.forEach((event) => {
    const key =
      event.rowId ??
      (event.driverId ? firstRowOfDriver.get(event.driverId) : undefined) ??
      (fallbackToFirstDriver && drivers[0] ? driverRowKey(drivers[0]) : undefined);
    if (!key) return;
    result[key]?.push(event);
  });

  return result;
}

/** Group drivers under their dispatcher name ("Unassigned" when none). */
export function groupDriversByDispatcher(drivers: Driver[]): Record<string, Driver[]> {
  const result: Record<string, Driver[]> = {};

  drivers.forEach((driver) => {
    const dispatcherName = driver.dispatcher || "Unassigned";
    if (!result[dispatcherName]) {
      result[dispatcherName] = [];
    }
    result[dispatcherName].push(driver);
  });

  return result;
}

/**
 * A driver's week totals, as the API computed them.
 *
 * This deliberately does NOT look at the driver's events. The backend decides
 * which loads belong to a week (`belongs_to_week_range`); re-deriving that here
 * from the rendered bars silently dropped every load delivering after the
 * visible week, and since the API only returns such a load in its start week,
 * that revenue landed in no week at all.
 */
export function driverMetrics(driver: Driver): { revenue: number; miles: number } {
  return { revenue: driver.totalRevenue ?? 0, miles: driver.totalMiles ?? 0 };
}

export interface DispatcherTotals {
  revenue: number;
  miles: number;
  rpm: number;
  planReach: number;
}

/**
 * Per-dispatcher totals for the WeekView header rows. `planReach` uses the
 * historical fixed $10k/driver plan (the per-driver split cell uses the
 * configurable gross target instead).
 */
export function computeDispatcherTotals(
  driversByDispatcher: Record<string, Driver[]>,
): Record<string, DispatcherTotals> {
  const totals: Record<string, DispatcherTotals> = {};

  Object.entries(driversByDispatcher).forEach(([dispatcherName, dispatcherDrivers]) => {
    let totalRevenue = 0;
    let totalMiles = 0;

    // Addition of API-provided numbers only — no decision about what counts.
    // The API's own group total equals the sum of its drivers' totals.
    dispatcherDrivers.forEach((driver) => {
      const { revenue, miles } = driverMetrics(driver);
      totalRevenue += revenue;
      totalMiles += miles;
    });

    const rpm = totalMiles > 0 ? totalRevenue / totalMiles : 0;
    const planReach = totalRevenue - dispatcherDrivers.length * 10000;

    totals[dispatcherName] = {
      revenue: totalRevenue,
      miles: totalMiles,
      rpm,
      planReach,
    };
  });

  return totals;
}

/** How many of the week's day columns an event spans, starting at `startDay`. */
export function calculateEventSpan(
  event: CalendarEvent,
  startDay: Date,
  days: Date[],
): { dayIndex: number; spanDays: number } {
  const eventStart = new Date(event.start);
  const eventEnd = new Date(event.end);

  // Find which day in the week this event starts
  const dayIndex = days.findIndex((day) => day && isSameDay(day, startDay));
  if (dayIndex === -1) return { dayIndex: -1, spanDays: 0 };

  // Calculate how many days it spans within this week
  let spanDays = 1;
  for (let i = dayIndex + 1; i < days.length; i++) {
    const currentDay = days[i];
    if (!currentDay) continue;

    if (isSameDay(currentDay, eventEnd) || (currentDay > eventStart && currentDay <= eventEnd)) {
      spanDays++;
    } else if (currentDay > eventEnd) {
      break;
    }
  }

  return { dayIndex, spanDays };
}

export interface DriverEventLayout {
  /** Events whose end day == another event's start day (they "touch"). */
  touchingEndIds: Set<string>;
  /** Vertical track index per event id (0 = first row inside the driver lane). */
  eventTrackIndex: Record<string, number>;
  /** Number of stacked tracks the driver lane needs. */
  trackCount: number;
}

/**
 * Assign each of a driver's events to a vertical track so overlapping events
 * stack instead of colliding. Touching events (end of one == start of the
 * other) intentionally share a track.
 */
export function layoutDriverEvents(driverEvents: CalendarEvent[]): DriverEventLayout {
  // Calculate layout tracks for events to prevent overlapping
  const sortedEvents = [...driverEvents].sort((a, b) => {
    const startDiff = new Date(a.start).getTime() - new Date(b.start).getTime();
    if (startDiff !== 0) return startDiff;
    return new Date(b.end).getTime() - new Date(a.end).getTime();
  });

  // Events whose end day == another event's start day (they "touch")
  const touchingEndIds = new Set<string>();
  sortedEvents.forEach((evA) => {
    sortedEvents.forEach((evB) => {
      if (evA.id !== evB.id && isSameDay(new Date(evA.end), new Date(evB.start))) {
        touchingEndIds.add(evA.id);
      }
    });
  });

  const tracks: CalendarEvent[][] = [];
  const eventTrackIndex: Record<string, number> = {};

  sortedEvents.forEach((event) => {
    let trackIndex = 0;
    let placed = false;

    const eventStart = startOfDay(new Date(event.start));
    const eventEnd = endOfDay(new Date(event.end));

    while (!placed) {
      const track = tracks[trackIndex] || [];
      const hasOverlap = track.some((existingEvent) => {
        // Touching events (end of one == start of other) go on the same track
        if (
          isSameDay(new Date(existingEvent.end), new Date(event.start)) ||
          isSameDay(new Date(event.end), new Date(existingEvent.start))
        )
          return false;
        return areIntervalsOverlapping(
          { start: eventStart, end: eventEnd },
          {
            start: startOfDay(new Date(existingEvent.start)),
            end: endOfDay(new Date(existingEvent.end)),
          },
        );
      });

      if (!hasOverlap) {
        if (!tracks[trackIndex]) tracks[trackIndex] = [];
        tracks[trackIndex]?.push(event);
        eventTrackIndex[event.id] = trackIndex;
        placed = true;
      } else {
        trackIndex++;
      }
    }
  });

  return { touchingEndIds, eventTrackIndex, trackCount: tracks.length };
}
