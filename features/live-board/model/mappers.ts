import type { GrossBoardEvent } from "@/entities/gross-board";
import type { LiveBoardEntry, LiveBoardListResponse } from "./types";
import type { Dispatch, DriverRef, PendingStatusChange, ReservedLoad, Waypoint } from "./dispatch";
import { formatETA, formatMiles, parseUtcInstant } from "./formatters";
import { stopKind } from "./waypoint-label";

export type LiveBoardTableQueryData = {
  dispatches: Dispatch[];
  pagination: {
    currentPage: number;
    totalPages: number;
    hasNext: boolean;
  };
};

/** One shared empty list, so a row without events keeps a stable `weekEvents`. */
const NO_EVENTS: GrossBoardEvent[] = [];

const buildStableRowId = (entry: LiveBoardEntry, rowIndex: number): string => {
  const primary =
    entry.drivers.length === 1
      ? entry.drivers[0]
      : entry.drivers.find((d) => d.is_primary) || entry.drivers[0];
  const first = entry.drivers[0];
  const driverUuid = primary?.uuid || first?.uuid;
  if (driverUuid) return driverUuid;
  if (entry.load?.uuid) return `load:${entry.load.uuid}`;
  if (entry.truck?.uuid) return `truck:${entry.truck.uuid}`;
  return `live-board-row:${rowIndex}`;
};

const formatStatusDisplay = (status: string) =>
  status
    .split("_")
    .map((word) => word.toUpperCase())
    .join(" ");

/* Per-timezone Intl caches: `toLocale*String` builds a new Intl.DateTimeFormat
   per call, and the mappers run for every row on every realtime patch —
   construction dwarfs `format()` itself. Timezones per board are a handful. */
const weekdayFormatByTz = new Map<string, Intl.DateTimeFormat>();
const weekdayFormatFor = (timeZone: string): Intl.DateTimeFormat => {
  let format = weekdayFormatByTz.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone });
    weekdayFormatByTz.set(timeZone, format);
  }
  return format;
};

/** `MON` for a `YYYY-MM-DD`; "" for a missing/garbled date — a scheduling gap
    must not print "INVALID DATE". */
const weekdayOf = (dateStr: string | null | undefined, timeZone: string): string => {
  if (!dateStr) return "";
  const date = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return weekdayFormatFor(timeZone).format(date).toUpperCase();
};

/** `HH:MM` of a stop-local naive datetime (`2026-09-05T11:30:00`); "" when absent. */
const naiveTime = (value: string | null | undefined): string => (value ? value.slice(11, 16) : "");

/** `YYYY-MM-DD` half of a stop-local naive datetime; "" when absent. */
const naiveDate = (value: string | null | undefined): string => (value ? value.slice(0, 10) : "");

/** `PU 09:00-11:30 SAT` / `DEL by 11:30 SAT` / `PU from 09:00 SAT`. */
const formatManualWindow = (
  type: string,
  start: string | null,
  end: string | null,
  timeZone: string,
): string => {
  const startTime = naiveTime(start);
  const endTime = naiveTime(end);
  const kind = stopKind(type);
  const day = weekdayOf(naiveDate(start) || naiveDate(end), timeZone);
  const window =
    startTime && endTime
      ? `${startTime}-${endTime}`
      : endTime
        ? `by ${endTime}`
        : `from ${startTime}`;
  return `${kind} ${window} ${day}`.replace(/\s+/g, " ").trim();
};

/**
 * The window the row is showing, taken from ONE source: a half-set stamp
 * ("by 11:30", no start) must not borrow its missing half from the current
 * stop's server values — that would print one stop's start against another
 * stop's end.
 */
const manualWindowOf = (
  entry: LiveBoardEntry,
): { manualEtaStart: string | null; manualEtaEnd: string | null } => {
  const stamp = entry.manual_eta_stamp;
  if (stamp && (stamp.manual_eta_start || stamp.manual_eta_end)) {
    return { manualEtaStart: stamp.manual_eta_start, manualEtaEnd: stamp.manual_eta_end };
  }
  return {
    manualEtaStart: entry.current_waypoint?.manual_eta_start ?? null,
    manualEtaEnd: entry.current_waypoint?.manual_eta_end ?? null,
  };
};

const EST_UPDATED_TIME_FORMAT = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "America/New_York",
});

const formatAppointment = (entry: LiveBoardEntry): string => {
  const EST_TIMEZONE = "America/New_York";

  /* What the dispatcher just set outranks everything the board derives — on
     whichever stop they chose, and even on a load with no current stop yet.
     Without this the column would answer a question nobody asked ("when is the
     stop the driver happens to be at scheduled?") right after someone told it
     when they expect the truck somewhere else. */
  const stamp = entry.manual_eta_stamp;
  if (stamp && (stamp.manual_eta_start || stamp.manual_eta_end)) {
    return formatManualWindow(
      stamp.type,
      stamp.manual_eta_start,
      stamp.manual_eta_end,
      EST_TIMEZONE,
    );
  }

  if (!entry.current_waypoint) {
    if (!entry.updated_at) return "";
    const formattedStatus = formatStatusDisplay(entry.display_status);
    const updatedDate = parseUtcInstant(entry.updated_at);
    // An unparseable timestamp still names the status — never
    // "READY Invalid Date INVALID DATE".
    if (!updatedDate) return formattedStatus;
    const time = EST_UPDATED_TIME_FORMAT.format(updatedDate);
    const day = weekdayFormatFor(EST_TIMEZONE).format(updatedDate).toUpperCase();
    return `${formattedStatus} ${time} ${day}`;
  }

  const waypoint = entry.current_waypoint;
  const type = waypoint.type.toLowerCase() === "pickup" ? "PU" : "DEL";

  if (waypoint.status.toLowerCase() === "arrived") {
    return `AT ${type}`;
  }

  /* The dispatcher's own window outranks the schedule it replaces (BAC-386):
     `manual_eta_end` is what the backend judges `on_time` against, so the cell
     must show what the row is actually measured by. Only the end set reads as
     a deadline ("by 11:30"), not as a window. */
  if (waypoint.manual_eta_start || waypoint.manual_eta_end) {
    return formatManualWindow(
      waypoint.type,
      waypoint.manual_eta_start ?? null,
      waypoint.manual_eta_end ?? null,
      EST_TIMEZONE,
    );
  }

  const startTime = waypoint.scheduled_start_time?.substring(0, 5) || "";
  const endTime = waypoint.scheduled_end_time?.substring(0, 5) || "";

  const startDateStr = waypoint.scheduled_start_date;
  const endDateStr = waypoint.scheduled_end_date || waypoint.scheduled_start_date;

  const startDay = weekdayOf(startDateStr, EST_TIMEZONE);
  const endDay = weekdayOf(endDateStr, EST_TIMEZONE);

  const timeStr = startTime === endTime ? startTime : `${startTime}-${endTime}`;
  const dateStr =
    startDateStr === endDateStr || !startDay || !endDay
      ? startDay || endDay
      : `${startDay}-${endDay}`;

  return `${type} ${timeStr} ${dateStr}`.replace(/\s+/g, " ").trim();
};

/**
 * Entry-identity cache. The realtime patchers are immutable — a changed row
 * is always a NEW entry object, an untouched row keeps its identity — so an
 * entry hit here is by definition the same data. This is what keeps 51 of 52
 * `row.original` identities stable across a one-row WS patch (the whole
 * downstream memo chain — portal-cell bail-outs, the sheet's per-row caches —
 * keys off that identity). `mapEntryToDispatch` is pure of its inputs (no
 * clock reads), so the cached result never goes stale.
 */
const dispatchByEntry = new WeakMap<LiveBoardEntry, Dispatch>();

const mapEntryToDispatch = (entry: LiveBoardEntry, rowIndex: number): Dispatch => {
  const cached = dispatchByEntry.get(entry);
  if (cached) return cached;
  const dispatch = buildDispatch(entry, rowIndex);
  // The last-resort row id embeds rowIndex — such a degenerate row (no
  // driver/load/truck uuid) must not pin an id from a stale position.
  if (!dispatch.id.startsWith("live-board-row:")) dispatchByEntry.set(entry, dispatch);
  return dispatch;
};

const buildDispatch = (entry: LiveBoardEntry, rowIndex: number): Dispatch => {
  const driverNames = entry.drivers.map((d) => d.user.full_name).join(" / ");
  const driverRefs: DriverRef[] = entry.drivers.map((d) => ({
    uuid: d.uuid,
    name: d.user.full_name,
  }));

  // Both numbers per driver (BAC-407), drivers joined by " / " as before.
  const driverPhones =
    entry.drivers
      .map((d) => [d.user.phone, d.user.secondary_phone].filter(Boolean).join(" · "))
      .filter((phones) => phones !== "")
      .join(" / ") || "";

  const reservedLoads: ReservedLoad[] = (entry.reserved_loads || []).map((rl) => ({
    uuid: rl.uuid,
    loadNumber: rl.load_number,
    onHold: rl.on_hold ?? false,
  }));

  // A draft load can carry a waypoint with no place yet — one such row must
  // not throw the whole board's mapping away (prod, 2026-09-08).
  const waypoints: Waypoint[] =
    entry.load?.waypoints?.map((wp) => ({
      uuid: wp.uuid,
      placeUuid: wp.place?.uuid ?? "",
      shortAddress: wp.place?.short_address ?? "",
      type: wp.type,
      order: wp.order,
    })) || [];

  const defaultOriginDelivery =
    entry.current_waypoint?.place?.short_address || waypoints[0]?.shortAddress || "";

  const primaryDriver =
    entry.drivers.length === 1 ? entry.drivers[0] : entry.drivers.find((d) => d.is_primary);
  const coDriver = entry.drivers.length > 1 ? entry.drivers.find((d) => !d.is_primary) : null;

  const psc = entry.pending_status_change;
  const pendingStatusChange: PendingStatusChange | null = psc
    ? {
        requestUuid: psc.request_uuid,
        driverUuid: psc.driver_uuid,
        coDriverUuid: psc.co_driver_uuid,
        loadUuid: psc.load_uuid,
        currentStatus: psc.current_status,
        requestedStatus: psc.requested_status,
        requestedBy: psc.requested_by,
        requestedAt: psc.requested_at,
      }
    : null;

  return {
    id: buildStableRowId(entry, rowIndex),
    company: entry.company ?? null,
    loadNumber: entry.load?.load_number || "",
    loadId: entry.load?.uuid || "",
    drivers: driverNames,
    driverRefs,
    driversPhone: driverPhones,
    primaryDriverId: primaryDriver?.uuid || "",
    primaryDriverContractType: primaryDriver?.contract_type || null,
    primaryDriverHasContract: primaryDriver?.has_active_contract ?? true,
    primaryDriverMeta: primaryDriver?.meta ?? null,
    coDriverId: coDriver?.uuid || null,
    coDriverContractType: coDriver?.contract_type || null,
    coDriverMeta: coDriver?.meta ?? null,
    truckNumber: entry.truck?.truck_number || "",
    truckId: entry.truck?.uuid || "",
    truckMotionState: entry.truck?.motion_state || null,
    truckMotionDuration: entry.truck?.motion_duration || null,
    trailerNumber: entry.trailer?.trailer_number || "",
    trailerId: entry.trailer?.uuid || "",
    // Sheet mode prints this string as-is (no avatars there), so a managing
    // team is labelled explicitly — "D1 (team)" — and "Group by dispatcher"
    // bands on it too. The grid ignores it whenever `managingTeam` is set.
    dispatcherName:
      entry.dispatcher?.user.full_name ||
      (entry.managing_team ? `${entry.managing_team.name} (team)` : ""),
    managingTeam: entry.managing_team ?? null,
    dispatcherUuid: entry.dispatcher?.uuid || "",
    status: entry.display_status,
    appointment: formatAppointment(entry),
    ...manualWindowOf(entry),
    originDelivery: defaultOriginDelivery,
    waypoints,
    currentLocation: entry.truck?.current_location || "",
    eta: formatETA(entry.current_waypoint?.eta || ""),
    milesLeft: formatMiles(entry.current_waypoint?.miles_left),
    onTime: entry.current_waypoint?.on_time || false,
    currentWaypointStatus: entry.current_waypoint?.status || undefined,
    currentWaypointType: entry.current_waypoint?.type || undefined,
    currentWaypointUuid: entry.current_waypoint?.uuid || undefined,
    isTeamLoad: entry.load?.is_team_load || false,
    isLaneLoad: entry.load?.is_lane_load || false,
    reservedLoads,
    pendingStatusChange,
    routeDeviation: entry.route_deviation ?? false,
    weekEvents: entry.events ?? NO_EVENTS,
  };
};

export const mapLiveBoardListResponseToTableData = (
  data: LiveBoardListResponse,
): LiveBoardTableQueryData => ({
  dispatches: data.drivers.map((entry, rowIndex) => mapEntryToDispatch(entry, rowIndex)),
  pagination: {
    currentPage: data.page,
    totalPages: data.total_pages,
    hasNext: data.has_next,
  },
});
