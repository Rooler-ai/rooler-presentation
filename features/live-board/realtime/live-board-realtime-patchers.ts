/**
 * Live-board WebSocket patchers — pure reducers on the API shape
 * (`LiveBoardEntry`). The realtime hook feeds every incoming
 * `company_update` event through `applyLiveBoardPagePatch` which routes it
 * here; the mapper in `../model/mappers.ts` then derives UI-facing
 * strings (appointment, originDelivery, …) on the next render, so
 * patchers can stay dumb and touch only the underlying server fields.
 *
 * Legacy equivalent: the old WS branch in `websocket-provider` (wrote
 * straight into a client store with a pre-mapped UI shape). Kept on the new
 * shape so that the mapper remains the single source of truth for
 * presentation logic.
 */
import type {
  LiveBoardCompany,
  LiveBoardDriver,
  LiveBoardEntry,
  LiveBoardTruck,
  LiveBoardWaypoint,
} from "@/features/live-board/model/types";
import type { ChannelContext } from "@/shared/realtime/event-bus";
import { getDriverEventUuid } from "@/shared/realtime/types";
import type {
  CompanyUpdateEventMap,
  DriverStateChangedEventData,
  LoadStateChangedEventData,
  LoadCurrentWaypointChangedEventData,
  LoadStatusChangeRequestedEventData,
  LoadStatusChangeResolvedEventData,
  TripStateChangedEventData,
  TruckDeviationEventData,
  TrailerUnassignedEventData,
  TruckLocationUpdatedEventData,
  TruckUnassignedEventData,
  WaypointETAUpdatedEventData,
  WaypointStateChangedEventData,
  WaypointReference,
  DriverUpdatedEventData,
} from "@/shared/realtime/types";

// --- predicates ---------------------------------------------------------

export const entryHasDriver = (entry: LiveBoardEntry, driverUuid: string): boolean =>
  entry?.drivers?.some((d) => d.uuid === driverUuid) ?? false;

export const entryHasLoad = (entry: LiveBoardEntry, loadUuid: string): boolean =>
  entry.load?.uuid === loadUuid;

export const entryHasTruck = (entry: LiveBoardEntry, truckUuid: string): boolean =>
  entry.truck?.uuid === truckUuid;

/**
 * Whether the row still belongs to `companyUuid` — the guard of every
 * "left company A" event. A transfer publishes `*_unassigned` on A and
 * `*_assigned` on B on two channels with no ordering between them, so the B
 * side's refetch can land first; an A-side removal must then leave the row
 * (now at B) alone. A row without the field (pre-multi-company cache) is
 * taken as matching — the old behaviour.
 */
export const entryInCompany = (entry: LiveBoardEntry, companyUuid: string): boolean =>
  entry.company === undefined || entry.company?.uuid.toLowerCase() === companyUuid.toLowerCase();

/**
 * The company a realtime ROW belongs to, read from its channel (handler
 * contract: company identity from `ctx`): a `live-board:company-{uuid}`
 * publication is that company's row, an org-channel one a pool row (`null`).
 * `undefined` when the channel says nothing (unparseable name).
 */
export const channelCompanyOf = (
  ctx: Pick<ChannelContext, "scope" | "id"> | undefined,
): LiveBoardCompany | null | undefined => {
  if (ctx?.scope === "company" && ctx.id) return { uuid: ctx.id };
  if (ctx?.scope === "org") return null;
  return undefined;
};

// --- helpers ------------------------------------------------------------

/**
 * Merge a `WaypointReference` (slim WS shape) into the entry's
 * `current_waypoint` (rich REST shape). We only touch fields the WS
 * event actually carries; everything else (place, eta, miles_left, …)
 * is preserved from the last REST snapshot.
 */
const mergeCurrentWaypoint = (
  prev: LiveBoardWaypoint | null,
  incoming: WaypointReference,
): LiveBoardWaypoint => {
  const base: LiveBoardWaypoint = prev ?? {
    uuid: incoming.waypoint_uuid,
    type: incoming.waypoint_type ?? "",
    status: incoming.waypoint_status,
    place: { uuid: "", short_address: incoming.place_short_address ?? "" },
    eta: null,
    miles_left: 0,
    on_time: true,
    scheduled_start_date: incoming.scheduled_start_date ?? "",
    scheduled_end_date: incoming.scheduled_end_date ?? "",
    scheduled_start_time: incoming.scheduled_start_time ?? "",
    scheduled_end_time: incoming.scheduled_end_time ?? "",
  };
  return {
    ...base,
    uuid: incoming.waypoint_uuid,
    type: incoming.waypoint_type ?? base.type,
    status: incoming.waypoint_status,
    place: incoming.place_short_address
      ? { ...base.place, short_address: incoming.place_short_address }
      : base.place,
    scheduled_start_date: incoming.scheduled_start_date ?? base.scheduled_start_date,
    scheduled_end_date: incoming.scheduled_end_date ?? base.scheduled_end_date,
    scheduled_start_time: incoming.scheduled_start_time ?? base.scheduled_start_time,
    scheduled_end_time: incoming.scheduled_end_time ?? base.scheduled_end_time,
  };
};

// --- per-event patchers -------------------------------------------------

const NON_LOAD_STATUSES = new Set([
  "ready",
  "re_update",
  "hold_for_load",
  "rest",
  "home",
  "vacation",
  "shop",
]);

const mapDriverStatusByUuid = (
  drivers: LiveBoardEntry["drivers"],
  driverUuid: string,
  status: string,
): LiveBoardEntry["drivers"] => drivers.map((d) => (d.uuid === driverUuid ? { ...d, status } : d));

export const patchDriverStateChanged = (
  entry: LiveBoardEntry,
  data: DriverStateChangedEventData,
): LiveBoardEntry => {
  if (!entryHasDriver(entry, data.driver_uuid)) return entry;

  const isNonLoad = NON_LOAD_STATUSES.has(data.display_status.toLowerCase());

  // Строка таблицы берёт `display_status`; у `LiveBoardDriver` своё поле
  // `status` — синхронизируем оба, как ожидает REST.
  let next: LiveBoardEntry = {
    ...entry,
    drivers: mapDriverStatusByUuid(entry.drivers, data.driver_uuid, data.driver_status),
    display_status: data.display_status,
    updated_at: new Date().toISOString(),
  };

  if (isNonLoad) {
    // Driver went off-load → drop load context & current waypoint.
    next = { ...next, load: null, current_waypoint: null };
  } else {
    if (data.load && next.load) {
      next = {
        ...next,
        load: {
          ...next.load,
          uuid: data.load.load_uuid,
          load_number: data.load.load_number,
        },
      };
    }
    if (data.current_waypoint) {
      next = {
        ...next,
        current_waypoint: mergeCurrentWaypoint(next.current_waypoint, data.current_waypoint),
      };
    }
    // Reserved → dispatched: strip the just-accepted load from reserved_loads.
    if (data.load && next.reserved_loads.length > 0) {
      const loadUuid = data.load.load_uuid;
      next = {
        ...next,
        reserved_loads: next.reserved_loads.filter((rl) => rl.uuid !== loadUuid),
      };
    }
  }

  // A new reservation always lands here, regardless of the current status.
  if (data.reserved_load_data) {
    const already = next.reserved_loads.some(
      (rl) => rl.uuid === data.reserved_load_data!.load_uuid,
    );
    if (!already) {
      next = {
        ...next,
        reserved_loads: [
          ...next.reserved_loads,
          {
            uuid: data.reserved_load_data.load_uuid,
            load_number: data.reserved_load_data.load_number,
          },
        ],
      };
    }
  }

  return next;
};

export const patchDriverUpdated = (
  entry: LiveBoardEntry,
  data: DriverUpdatedEventData,
): LiveBoardEntry => {
  const driverUuid = getDriverEventUuid(data);
  if (!entryHasDriver(entry, driverUuid)) return entry;
  // Identity + status + is_primary (team «primary» drives which row shows tags).
  // `meta` when present updates the notes/tags via `mapEntryToDispatch`.
  const fullName = `${data.user.first_name} ${data.user.last_name}`.trim();
  let next: LiveBoardEntry = {
    ...entry,
    drivers: entry.drivers.map((d) => {
      if (d.uuid !== driverUuid) return d;
      const nextDriver: LiveBoardDriver = {
        ...d,
        status: data.driver_status,
        is_primary: data.is_primary,
        user: {
          ...d.user,
          full_name: fullName,
          phone: data.user.phone ?? d.user.phone,
        },
      };
      if (data.meta !== undefined) {
        nextDriver.meta = data.meta;
      }
      return nextDriver;
    }),
    updated_at: new Date().toISOString(),
  };

  // The row's rig (truck/trailer/dispatcher) mirrors its primary driver's
  // assignments, and the event carries them as slim summaries — sync them when
  // THIS driver defines the rig (the mapper's primary-pick, computed on the
  // pre-patch state: a single-driver row counts even with `is_primary` false,
  // as the wire data actually ships it). `undefined` = field absent → keep;
  // `null` = unassigned → clear. A changed truck keeps no stale telemetry —
  // location/motion arrive on the next `truck_location_updated`.
  const rigDriver =
    entry.drivers.length === 1
      ? entry.drivers[0]
      : (entry.drivers.find((d) => d.is_primary) ?? entry.drivers[0]);
  if (rigDriver?.uuid === driverUuid) {
    if (data.current_truck !== undefined) {
      next = {
        ...next,
        truck: data.current_truck
          ? entry.truck?.uuid === data.current_truck.uuid
            ? { ...entry.truck, truck_number: data.current_truck.truck_number }
            : {
                uuid: data.current_truck.uuid,
                truck_number: data.current_truck.truck_number,
                current_location: "",
                motion_state: null,
                motion_duration: null,
              }
          : null,
      };
    }
    if (data.current_trailer !== undefined) {
      next = {
        ...next,
        trailer: data.current_trailer
          ? { uuid: data.current_trailer.uuid, trailer_number: data.current_trailer.trailer_number }
          : null,
      };
    }
    if (data.current_dispatcher !== undefined) {
      next = {
        ...next,
        dispatcher: data.current_dispatcher
          ? {
              uuid: data.current_dispatcher.uuid,
              user:
                entry.dispatcher?.uuid === data.current_dispatcher.uuid
                  ? { ...entry.dispatcher.user, full_name: data.current_dispatcher.name }
                  : { uuid: "", full_name: data.current_dispatcher.name, phone: null },
            }
          : null,
      };
    }
    // The two slots are exclusive on the backend (BAC-384): a snapshot naming a
    // team clears the person and vice versa, so the row never shows both.
    if (data.managing_team !== undefined) {
      next = {
        ...next,
        managing_team: data.managing_team
          ? { uuid: data.managing_team.uuid, name: data.managing_team.name }
          : null,
        ...(data.managing_team ? { dispatcher: null } : {}),
      };
    } else if (data.current_dispatcher) {
      next = { ...next, managing_team: null };
    }
  }

  return next;
};

export const patchLoadStateChanged = (
  entry: LiveBoardEntry,
  data: LoadStateChangedEventData,
): LiveBoardEntry => {
  const loadUuid = data.load.load_uuid;

  // Cancelled/completed loads: purge them from reservations on **every**
  // entry, not just the one carrying the load. Caller will map over the
  // whole list.
  if (data.status === "cancelled" || data.status === "completed") {
    if (!entry.reserved_loads.some((rl) => rl.uuid === loadUuid)) return entry;
    return {
      ...entry,
      reserved_loads: entry.reserved_loads.filter((rl) => rl.uuid !== loadUuid),
      updated_at: new Date().toISOString(),
    };
  }

  if (!entryHasLoad(entry, loadUuid)) return entry;

  let next: LiveBoardEntry = {
    ...entry,
    updated_at: new Date().toISOString(),
  };
  if (data.display_status !== null) {
    next = { ...next, display_status: data.display_status };
  }
  if (next.load) {
    next = {
      ...next,
      load: { ...next.load, load_number: data.load.load_number },
    };
  }
  if (data.current_waypoint) {
    next = {
      ...next,
      current_waypoint: mergeCurrentWaypoint(next.current_waypoint, data.current_waypoint),
    };
  }
  return next;
};

export const patchTripStateChanged = (
  entry: LiveBoardEntry,
  data: TripStateChangedEventData,
): LiveBoardEntry => {
  if (!data.load || !entryHasLoad(entry, data.load.load_uuid)) return entry;
  if (data.display_status === null) return entry;
  return {
    ...entry,
    display_status: data.display_status,
    updated_at: new Date().toISOString(),
  };
};

export const patchWaypointStateChanged = (
  entry: LiveBoardEntry,
  data: WaypointStateChangedEventData,
): LiveBoardEntry => {
  if (!entryHasLoad(entry, data.load_uuid)) return entry;
  if (entry.current_waypoint?.uuid !== data.waypoint_uuid) return entry;
  return {
    ...entry,
    current_waypoint: { ...entry.current_waypoint, status: data.status },
    updated_at: new Date().toISOString(),
  };
};

export const patchLoadCurrentWaypointChanged = (
  entry: LiveBoardEntry,
  data: LoadCurrentWaypointChangedEventData,
): LiveBoardEntry => {
  if (!entryHasLoad(entry, data.load_uuid)) return entry;
  return {
    ...entry,
    current_waypoint: data.current_waypoint
      ? mergeCurrentWaypoint(entry.current_waypoint, data.current_waypoint)
      : null,
    updated_at: new Date().toISOString(),
  };
};

export const patchTruckLocationUpdated = (
  entry: LiveBoardEntry,
  data: TruckLocationUpdatedEventData,
): LiveBoardEntry => {
  if (!entry.truck) return entry;
  const incoming = data.trucks.find((t) => t.truck_uuid === entry.truck?.uuid);
  if (!incoming) return entry;
  const nextTruck: LiveBoardTruck = {
    ...entry.truck,
    current_location: incoming.current_location ?? entry.truck.current_location,
    motion_state:
      (incoming.motion_state as LiveBoardTruck["motion_state"]) ?? entry.truck.motion_state,
    motion_duration: incoming.motion_duration ?? entry.truck.motion_duration,
  };
  /* No `updated_at` stamp: one provider sync frame carries the whole fleet
     (~120 trucks), and rows without a current stop render the Appointment cell
     from `updated_at` — stamping here batch-flashed every idle row on every
     sync wave. A location tick is telemetry, not "the row changed". */
  return { ...entry, truck: nextTruck };
};

export const patchWaypointETAUpdated = (
  entry: LiveBoardEntry,
  data: WaypointETAUpdatedEventData,
): LiveBoardEntry => {
  if (!entry.load || !entry.current_waypoint) return entry;
  const loadUuid = entry.load.uuid;
  const cwpUuid = entry.current_waypoint.uuid;
  const incoming = data.waypoints.find(
    (wp) => wp.load.load_uuid === loadUuid && wp.waypoint_uuid === cwpUuid,
  );
  if (!incoming) return entry;
  return {
    ...entry,
    /* The event only ever describes the CURRENT stop, so it supersedes an
       optimistic stamp about that same stop — including one this session set
       and someone else has since cleared. A stamp about another stop stands. */
    manual_eta_stamp:
      entry.manual_eta_stamp?.waypoint_uuid === incoming.waypoint_uuid
        ? null
        : entry.manual_eta_stamp,
    current_waypoint: {
      ...entry.current_waypoint,
      eta: incoming.eta ?? entry.current_waypoint.eta,
      /* Assigned, not `??`-merged like the tracked fields above: the event is a
         snapshot of the stop, so a null here means the dispatcher CLEARED the
         window, and keeping the old value would resurrect it. (The board's
         REST payload carries `manual_eta_*` for the current stop too — the
         BAC-386 gap is closed — so refetches preserve the window as well.) */
      manual_eta_start: incoming.manual_eta_start,
      manual_eta_end: incoming.manual_eta_end,
      miles_left: incoming.miles_left ?? entry.current_waypoint.miles_left,
      on_time: incoming.on_time ?? entry.current_waypoint.on_time,
    },
    /* No `updated_at` stamp — same reasoning as `patchTruckLocationUpdated`:
       ETA recalc waves are fleet-wide telemetry, not a row change. */
  };
};

/**
 * Driver asked to change a load's status → show the pending badge on the row.
 * Matched by `driver_uuid` (the row's primary driver). The WS payload is the
 * same shape as the REST `pending_status_change` field, so we drop it in as-is.
 */
export const patchLoadStatusChangeRequested = (
  entry: LiveBoardEntry,
  data: LoadStatusChangeRequestedEventData,
): LiveBoardEntry => {
  if (!entryHasDriver(entry, data.driver_uuid)) return entry;
  return {
    ...entry,
    pending_status_change: {
      request_uuid: data.request_uuid,
      driver_uuid: data.driver_uuid,
      co_driver_uuid: data.co_driver_uuid,
      load_uuid: data.load_uuid,
      current_status: data.current_status,
      requested_status: data.requested_status,
      requested_by: data.requested_by,
      requested_at: data.requested_at,
    },
    updated_at: new Date().toISOString(),
  };
};

/**
 * Request closed (approved/rejected/expired/cancelled/superseded) → drop the
 * badge. Clears **only** when `request_uuid` matches the row's current pending,
 * so a stale `resolved` for an already-replaced request can't wipe a newer one.
 * The status itself (on approve) is patched by the existing `*_state_changed`
 * events, not here.
 */
export const patchLoadStatusChangeResolved = (
  entry: LiveBoardEntry,
  data: LoadStatusChangeResolvedEventData,
): LiveBoardEntry => {
  const pending = entry.pending_status_change;
  if (!pending || pending.request_uuid !== data.request_uuid) return entry;
  return {
    ...entry,
    pending_status_change: null,
    updated_at: new Date().toISOString(),
  };
};

/**
 * FRONTEND-123: highlight the row while its truck is confirmed off route.
 * Only `off_route` sets the flag and only `rejoined` clears it — `drifting` /
 * `deviation_suppressed` are the hysteresis band ("no alarm" per
 * `TruckDeviationEventData`) and the `reroute_*` / `speeding` kinds are a
 * different concern, so they no-op here.
 */
export const patchTruckDeviation = (
  entry: LiveBoardEntry,
  data: TruckDeviationEventData,
): LiveBoardEntry => {
  if (!entryHasDriver(entry, data.driver_uuid)) return entry;
  if (data.kind === "off_route") {
    if (entry.route_deviation) return entry;
    return { ...entry, route_deviation: true, updated_at: new Date().toISOString() };
  }
  if (data.kind === "rejoined") {
    if (!entry.route_deviation) return entry;
    return { ...entry, route_deviation: false, updated_at: new Date().toISOString() };
  }
  return entry;
};

// --- live_board_driver_changed (row-level remove / full-row upsert) ------

/**
 * Narrows the wire `entry` of a `live_board_driver_changed` upsert to the
 * feature's normalized `LiveBoardEntry`. The event ships the same shape as one
 * element of `GET /live-board`'s `drivers[]`; anything optional the normalized
 * model requires is defaulted, and a payload without the essentials (drivers,
 * display_status) is rejected — the caller then simply ignores the event.
 */
/**
 * `channelCompany` (see `channelCompanyOf`) stands in for a wire row that
 * carries no `company` block; left `undefined`, the merge keeps the cached
 * row's company instead of blanking it.
 */
export const normalizeLiveBoardChangedEntry = (
  raw: unknown,
  channelCompany?: LiveBoardCompany | null,
): LiveBoardEntry | null => {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const candidate = raw as Partial<LiveBoardEntry>;
  if (!Array.isArray(candidate.drivers) || candidate.drivers.length === 0) return null;
  if (typeof candidate.display_status !== "string") return null;
  const entry = {
    truck: null,
    trailer: null,
    dispatcher: null,
    load: null,
    current_waypoint: null,
    reserved_loads: [],
    pending_status_change: null,
    updated_at: new Date().toISOString(),
    ...candidate,
  } as LiveBoardEntry;
  if (entry.company === undefined && channelCompany !== undefined) entry.company = channelCompany;
  return entry;
};

/**
 * Replaces a cached row with the upserted one, carrying over what only the
 * client knows: `route_deviation` (no REST/event field exists — WS-only flag)
 * and the optimistic manual-ETA stamp — UNLESS the stamp describes the entry's
 * current stop, whose `manual_eta_*` the event now carries authoritatively.
 * The week's `events` carry over too: the event's row has none (the board
 * refetches after its own event edits instead).
 */
export const mergeUpsertedEntry = (prev: LiveBoardEntry, next: LiveBoardEntry): LiveBoardEntry => ({
  ...next,
  // A wire row without the block keeps the known company (never blanked).
  company: next.company !== undefined ? next.company : prev.company,
  events: next.events ?? prev.events,
  route_deviation: prev.route_deviation,
  manual_eta_stamp:
    prev.manual_eta_stamp && prev.manual_eta_stamp.waypoint_uuid !== next.current_waypoint?.uuid
      ? prev.manual_eta_stamp
      : null,
});

/**
 * Whether the row's loads moved — its current load or its reserved queue.
 * Those are what put a load card on (or take one off) the driver's week, and
 * the upserted row carries no `events`, so the board must refetch for them.
 */
export const weekLoadsChanged = (prev: LiveBoardEntry, next: LiveBoardEntry): boolean => {
  const loadsOf = (entry: LiveBoardEntry) =>
    [entry.load?.uuid ?? "", ...(entry.reserved_loads ?? []).map((load) => load.uuid)].join(",");
  return loadsOf(prev) !== loadsOf(next);
};

/**
 * One comparable value per `LIVE_BOARD_FILTER_KEY_FIELDS` position — the
 * dimensions the server can filter the board by. Multi-driver values are
 * sorted so ordering churn can't fake a change.
 */
const filterDimensionValues = (entry: LiveBoardEntry): string[] => [
  entry.dispatcher?.uuid ?? "",
  entry.drivers
    .map((d) => d.uuid)
    .sort()
    .join(","),
  entry.truck?.uuid ?? "",
  entry.trailer?.uuid ?? "",
  entry.load?.broker?.uuid ?? "",
  entry.drivers
    .map((d) => d.contract_type ?? "")
    .sort()
    .join(","),
  `${entry.display_status}:${entry.drivers.map((d) => d.status).join(",")}`,
  entry.managing_team?.uuid ?? "",
  entry.load?.uuid ?? "",
  entry.current_waypoint?.place?.uuid ?? "",
  String(entry.current_waypoint?.on_time ?? ""),
];

/**
 * Which filterable dimensions differ between the cached row and the upserted
 * one — the realtime hook refetches only the filtered board variants whose
 * filter mentions one of these (an in-place patch can change a row's CONTENT
 * everywhere, but never its MEMBERSHIP in a server-filtered variant).
 */
export const changedFilterDimensions = (
  prev: LiveBoardEntry,
  next: LiveBoardEntry,
): ReadonlySet<number> => {
  const before = filterDimensionValues(prev);
  const after = filterDimensionValues(next);
  const changed = new Set<number>();
  before.forEach((value, index) => {
    if (value !== after[index]) changed.add(index);
  });
  return changed;
};

// --- company assignment (doc 12 §2.16) ----------------------------------

/**
 * `truck_unassigned`: the server clears the truck's current pointers, so a
 * row of company A showing it loses the truck cell. Rows of another company
 * are left alone (see `entryInCompany`). Assignments need no patcher: a rig
 * reaches the board through `driver_updated.current_truck`.
 */
export const patchTruckUnassigned = (
  entry: LiveBoardEntry,
  data: TruckUnassignedEventData,
): LiveBoardEntry =>
  entryHasTruck(entry, data.truck_uuid) && entryInCompany(entry, data.company_uuid)
    ? { ...entry, truck: null }
    : entry;

/** `trailer_unassigned` — as `patchTruckUnassigned`, for the trailer cell. */
export const patchTrailerUnassigned = (
  entry: LiveBoardEntry,
  data: TrailerUnassignedEventData,
): LiveBoardEntry =>
  entry.trailer?.uuid === data.trailer_uuid && entryInCompany(entry, data.company_uuid)
    ? { ...entry, trailer: null }
    : entry;

// --- exhaustive map -----------------------------------------------------

export type PatchableEventType = Extract<
  keyof CompanyUpdateEventMap,
  | "driver_updated"
  | "driver_state_changed"
  | "load_state_changed"
  | "trip_state_changed"
  | "waypoint_state_changed"
  | "load_current_waypoint_changed"
  | "load_status_change_requested"
  | "load_status_change_resolved"
  | "truck_location_updated"
  | "waypoint_eta_updated"
  | "truck_deviation"
  | "truck_unassigned"
  | "trailer_unassigned"
>;

/**
 * `driver_created` / `driver_assigned` are intentionally excluded — adding a
 * new row to an infinite list requires knowledge of sort/pagination that the
 * WS event doesn't carry. The realtime hook invalidates the list in that case
 * and lets TanStack refetch the first page. `driver_unassigned` removes the
 * row instead (`removeDriverRow`).
 */
export const PATCHABLE_EVENT_TYPES: ReadonlyArray<PatchableEventType> = [
  "driver_updated",
  "driver_state_changed",
  "load_state_changed",
  "trip_state_changed",
  "waypoint_state_changed",
  "load_current_waypoint_changed",
  "load_status_change_requested",
  "load_status_change_resolved",
  "truck_location_updated",
  "waypoint_eta_updated",
  "truck_deviation",
  "truck_unassigned",
  "trailer_unassigned",
];
