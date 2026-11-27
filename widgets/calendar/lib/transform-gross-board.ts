import { format, parseISO, setHours } from "date-fns";

import type {
  CreateGrossBoardEventRequest,
  GrossBoardDispatcherGroup,
  GrossBoardEvent,
  GrossBoardTrailerRef,
  GrossBoardTruckRef,
} from "@/entities/gross-board/model/types";
import { grossBoardGroupKey, grossBoardGroupLabel, isTeamGroup } from "@/entities/gross-board";
import type { CalendarEvent, EventColor, Driver } from "@/features/calendar";

export interface TransformedBoard {
  drivers: Driver[];
  events: CalendarEvent[];
  dispatcherMap: Record<string, string>;
}

/** The driver's assignment as the board reads it today — what a stamp is compared against. */
export interface CurrentAssignment {
  truck: GrossBoardTruckRef | null;
  trailer: GrossBoardTrailerRef | null;
}

/**
 * The event's stamped truck/trailer (BAC-385) minus everything that still
 * matches the driver's current assignment — `null` when nothing differs, so
 * the board only marks rows whose history actually diverged. A missing stamp
 * (pre-migration rows the backfill could not resolve) never counts as a
 * difference: an unknown past is not a changed one.
 */
function assignmentSnapshot(
  event: GrossBoardEvent,
  current: CurrentAssignment,
): CalendarEvent["assignmentSnapshot"] {
  const sameRef = (
    stamped: { uuid: string } | null | undefined,
    now: { uuid: string } | null | undefined,
  ) => !stamped || stamped.uuid === now?.uuid;

  const truckNumber = sameRef(event.truck, current.truck)
    ? null
    : (event.truck?.truck_number ?? null);
  const trailerNumber = sameRef(event.trailer, current.trailer)
    ? null
    : (event.trailer?.trailer_number ?? null);

  if (!truckNumber && !trailerNumber) return undefined;
  return { truckNumber, trailerNumber };
}

// Convert one API gross-board event into the calendar's event shape. Returns
// null when the event has no start date (nothing to place on the grid).
export function toCalendarEvent(
  event: GrossBoardEvent,
  driverUuid: string,
  current: CurrentAssignment = { truck: null, trailer: null },
  /** The row this event arrived on — see `Driver.rowId`. */
  rowId?: string,
): CalendarEvent | null {
  if (!event.start_date) return null;

  const startDate = parseISO(event.start_date);
  // If end_date is null, treat it as a single-day event.
  const endDate = event.end_date ? parseISO(event.end_date) : startDate;
  const objectType = event.object_type as "load" | "draft" | "event";

  let eventTitle: string;
  if (objectType === "load" && event.load_summary) {
    eventTitle = `${event.load_summary.load_number} ($${event.rate || 0})`;
  } else {
    eventTitle = event.title || (objectType === "draft" ? "Draft" : "Untitled Event");
  }

  return {
    id: event.uuid,
    title: eventTitle,
    description: event.description || "",
    start: setHours(startDate, 9), // Default to 9 AM
    end: setHours(endDate, 17), // Default to 5 PM
    color:
      (event.color as EventColor) ||
      (objectType === "load" ? "blue" : objectType === "draft" ? "rose" : "violet"),
    location: undefined,
    miles: event.miles || undefined,
    revenue: event.rate || undefined,
    driverId: driverUuid,
    company: event.company ?? null,
    rowId,
    allDay: event.end_date ? event.start_date !== event.end_date : false,
    mode: objectType === "load" ? "load" : undefined,
    objectType,
    loadUuid: event.load_summary?.uuid,
    notes: event.notes || [],
    meta: event.meta || undefined,
    assignmentSnapshot: assignmentSnapshot(event, current),
  };
}

/**
 * The create request for a draft or typed event made on a week grid (the
 * day's "+" menu or the new-event popover) — what `POST /gross-boards` takes.
 * `dispatcherUuid` is the PERSON the driver's row is filed under.
 */
export function toGrossBoardCreateRequest(
  event: CalendarEvent,
  dispatcherUuid: string,
): CreateGrossBoardEventRequest {
  const objectTypeLower = (event.objectType || "event").toLowerCase();
  return {
    object_type: objectTypeLower === "draft" ? "draft" : "event",
    primary_driver_uuid: event.driverId || "",
    dispatcher_uuid: dispatcherUuid,
    title: event.title || undefined,
    description: event.description ?? null,
    color: event.color || "violet",
    rate: event.revenue ?? null,
    miles: event.miles ?? null,
    start_date: format(event.start, "yyyy-MM-dd"),
    end_date: format(event.end, "yyyy-MM-dd"),
    ...(event.meta && { meta: event.meta }),
  };
}

// Flatten an API gross-board response (dispatcher groups → drivers → events)
// into calendar drivers, events and the driver→dispatcher map.
export function transformGroups(groups: GrossBoardDispatcherGroup[]): TransformedBoard {
  const dispatcherMap: Record<string, string> = {};
  const drivers: Driver[] = [];
  const events: CalendarEvent[] = [];

  groups.forEach((group) => {
    group.drivers.forEach((driverWithEvents) => {
      const driver = driverWithEvents.driver;
      const coDriver = driverWithEvents.co_driver;
      const truck = driverWithEvents.truck;

      /* One row per dispatcher+driver. The same driver shows up under two
         dispatchers whenever some of their loads carry a `dispatcher_uuid` and
         others don't; without this the two rows collapse into one. */
      const rowId = `${grossBoardGroupKey(group)}:${driver.uuid}`;

      /* First group wins: a driver in two groups has one "real" dispatcher and
         an Unassigned spillover, and the spillover must not claim them. */
      // Only a PERSON goes into the map — it feeds `dispatcher_uuid` on event
      // create, and a team group's legacy `dispatcher` block is not a dispatcher.
      if (group.dispatcher?.uuid && !isTeamGroup(group) && !dispatcherMap[driver.uuid]) {
        dispatcherMap[driver.uuid] = group.dispatcher.uuid;
      }

      let driverName = driver.full_name || "Unknown";
      if (driverWithEvents.is_team && coDriver) driverName += ` / ${coDriver.full_name}`;

      drivers.push({
        id: driver.uuid,
        rowId,
        name: driverName,
        truckNumber: truck?.truck_number || undefined,
        truckId: truck?.uuid || undefined,
        trailerNumber: driverWithEvents.trailer?.trailer_number || undefined,
        trailerId: driverWithEvents.trailer?.uuid || undefined,
        rating: driverWithEvents.rating ?? null,
        contractType: driverWithEvents.contract_type ?? null,
        contractUuid: driverWithEvents.contract_uuid ?? null,
        hasActiveContract: driverWithEvents.has_active_contract ?? true,
        // A team's rows band under "<team> (team)" — see `grossBoardGroupLabel`.
        dispatcher: grossBoardGroupLabel(group),
        // Straight from the API, never recomputed from `events` — see Driver.totalRevenue.
        totalRevenue: driverWithEvents.total_revenue ?? 0,
        totalMiles: driverWithEvents.total_miles ?? 0,
        rpm: driverWithEvents.rpm ?? 0,
      });

      driverWithEvents.events.forEach((event) => {
        const calendarEvent = toCalendarEvent(
          event,
          driver.uuid,
          { truck: truck ?? null, trailer: driverWithEvents.trailer ?? null },
          rowId,
        );
        if (calendarEvent) events.push(calendarEvent);
      });
    });
  });

  return { drivers, events, dispatcherMap };
}
