import type { TripAssignmentType } from "@/shared/api/generated/models";
import type {
  EditLoadFormValues,
  EditTripFormValues,
  EditWaypointFieldsValues,
  EditWaypointsFormValues,
} from "@/shared/schemas";

import type { TripChanges, WaypointPatch } from "../hooks";
import { joinWallClock, splitWallClock } from "./wall-clock";
import type { UpdateTripRequest } from "../api/trip";
import type { UpdateWaypointRequest } from "../api/waypoints";
import type { Load, LoadTrip, UpdateLoadRequest, Waypoint } from "../model/types";

export function toFormValues(load: Load): EditLoadFormValues {
  return {
    status: null,
    load_number: load.load_number ?? "",
    commodity: load.commodity ?? "",
    rate: String(load.rate ?? ""),
    weight: String(load.weight ?? ""),
    broker_uuid: load.broker?.uuid ?? "",
    dispatcher_uuid: load.dispatcher?.uuid ?? null,
    assigned_team_uuid: load.assigned_team?.uuid ?? null,
  };
}

/**
 * The "Dispatcher" control's two slots on the wire. `PATCH /loads` rejects a
 * request naming both (explainer #174 §4) and clears the other slot itself when
 * one is set — so a change sends exactly one key: the slot now filled, or, when
 * the load is left unassigned, a `null` for the slot that used to be.
 */
export function diffManagerValues(
  load: Pick<Load, "dispatcher" | "assigned_team">,
  values: Pick<EditLoadFormValues, "dispatcher_uuid" | "assigned_team_uuid">,
): Pick<UpdateLoadRequest, "dispatcher_uuid" | "assigned_team_uuid"> {
  const dispatcherChanged = (values.dispatcher_uuid ?? null) !== (load.dispatcher?.uuid ?? null);
  const teamChanged = (values.assigned_team_uuid ?? null) !== (load.assigned_team?.uuid ?? null);
  if (!dispatcherChanged && !teamChanged) return {};
  if (values.assigned_team_uuid) return { assigned_team_uuid: values.assigned_team_uuid };
  if (values.dispatcher_uuid) return { dispatcher_uuid: values.dispatcher_uuid };
  return load.assigned_team ? { assigned_team_uuid: null } : { dispatcher_uuid: null };
}

export function diffFormValues(load: Load, values: EditLoadFormValues): UpdateLoadRequest {
  const data: UpdateLoadRequest = {};
  if (values.load_number !== load.load_number) data.load_number = values.load_number;
  // A blanked commodity clears it: `null`, not "" — the API refuses an empty string (422).
  if (values.commodity !== (load.commodity ?? "")) {
    data.commodity = values.commodity.trim() === "" ? null : values.commodity;
  }
  // Rate and weight are optional. Blank means "none": it is left alone when the
  // load has none either, and clears the stored value (null) when it had one —
  // never `Number("")`, which is 0 and would write a $0 rate nobody typed.
  const numberPatch = (text: string, current: number | null | undefined) => {
    // A lone "." passes the schema as a number still being typed; it is blank.
    const blank = text.trim() === "" || text.trim() === ".";
    if (blank) return current == null ? undefined : null;
    return Number(text) !== current ? Number(text) : undefined;
  };
  const rate = numberPatch(values.rate, load.rate);
  if (rate !== undefined) data.rate = rate;
  const weight = numberPatch(values.weight, load.weight);
  if (weight !== undefined) data.weight = weight;
  if (values.broker_uuid !== (load.broker?.uuid ?? "")) data.broker_uuid = values.broker_uuid;
  Object.assign(data, diffManagerValues(load, values));
  return data;
}

export function primaryDriverUuid(trip: LoadTrip): string | null {
  return (trip.drivers.find((d) => d.is_primary) ?? trip.drivers[0])?.uuid ?? null;
}

export function secondaryDriverUuid(trip: LoadTrip): string | null {
  const primary = primaryDriverUuid(trip);
  return trip.drivers.find((d) => d.uuid !== primary)?.uuid ?? null;
}

export function toTripFormValues(trip: LoadTrip | null): EditTripFormValues {
  return {
    driver_uuid: trip ? primaryDriverUuid(trip) : null,
    secondary_driver_uuid: trip ? secondaryDriverUuid(trip) : null,
    truck_uuid: trip?.truck?.uuid ?? null,
    trailer_uuid: trip?.trailer?.uuid ?? null,
    loaded_miles: String(trip?.loaded_miles ?? 0),
    deadhead_miles: String(trip?.deadhead_miles ?? 0),
    gross_amount: trip?.gross_amount ?? "",
  };
}

export function diffTripValues(trip: LoadTrip, values: EditTripFormValues): TripChanges {
  const unassign: TripAssignmentType[] = [];
  const assign: { type: TripAssignmentType; uuid: string }[] = [];

  const resources: [TripAssignmentType, string | null, string | null][] = [
    ["truck", trip.truck?.uuid ?? null, values.truck_uuid],
    ["trailer", trip.trailer?.uuid ?? null, values.trailer_uuid],
  ];
  for (const [type, current, next] of resources) {
    if (next === current) continue;
    if (next) assign.push({ type, uuid: next });
    else unassign.push(type);
  }

  // Drivers go through the whole-crew PUT (BAC-278): both slots, null = empty.
  const crewChanged =
    values.driver_uuid !== primaryDriverUuid(trip) ||
    values.secondary_driver_uuid !== secondaryDriverUuid(trip);
  const crew = crewChanged
    ? {
        primary_driver_uuid: values.driver_uuid,
        secondary_driver_uuid: values.secondary_driver_uuid,
      }
    : null;

  const patch: UpdateTripRequest = {};
  // A trip with no miles yet shows 0 in the form (`toTripFormValues`), so the
  // comparison takes the same 0 — otherwise every Save of the load wrote a 0
  // nobody typed over the empty value.
  if (Number(values.loaded_miles) !== (trip.loaded_miles ?? 0)) {
    patch.loaded_miles = Number(values.loaded_miles);
  }
  if (Number(values.deadhead_miles) !== (trip.deadhead_miles ?? 0)) {
    patch.deadhead_miles = Number(values.deadhead_miles);
  }
  // Blank clears it back to null — the backend then falls back to the load rate.
  const nextGross = values.gross_amount.trim();
  const currentGross = trip.gross_amount ?? "";
  if (nextGross !== currentGross) {
    patch.gross_amount = nextGross === "" ? null : Number(nextGross);
  }

  return { tripUuid: trip.uuid, crew, unassign, assign, patch };
}

export function toWaypointRow(waypoint: Waypoint): EditWaypointFieldsValues {
  const checkIn = splitWallClock(waypoint.check_in);
  const checkOut = splitWallClock(waypoint.check_out);
  return {
    uuid: waypoint.uuid,
    type: waypoint.type,
    place_uuid: waypoint.place?.uuid ?? null,
    scheduled_start_date: waypoint.scheduled_start_date ?? "",
    scheduled_start_time: waypoint.scheduled_start_time?.slice(0, 5) ?? "",
    scheduled_end_date: waypoint.scheduled_end_date ?? "",
    scheduled_end_time: waypoint.scheduled_end_time?.slice(0, 5) ?? "",
    check_in_date: checkIn.date,
    check_in_time: checkIn.time,
    check_out_date: checkOut.date,
    check_out_time: checkOut.time,
  };
}

/**
 * What Save compares the stop rows against: the server's stops as they are now
 * (their order, a stop added in this edit session), each carrying the fields it
 * had when Edit was pressed. The form rows were seeded from that moment and are
 * not re-seeded by a refetch, so comparing them with a newer server copy reads
 * every change someone else made meanwhile as the user's own and writes the
 * stale value back — a driver's check-in arriving mid-edit was erased that way.
 * A stop that is not in the snapshot (added since) keeps its current fields.
 */
export function waypointsAtEditStart(current: Waypoint[], atEditStart: Waypoint[]): Waypoint[] {
  const snapshot = new Map(atEditStart.map((waypoint) => [waypoint.uuid, waypoint]));
  return current.map((waypoint) => snapshot.get(waypoint.uuid) ?? waypoint);
}

export function diffWaypointValues(
  serverWaypoints: Waypoint[],
  orderedWaypoints: Waypoint[],
  values: EditWaypointsFormValues,
): WaypointPatch[] {
  const byUuid = new Map(serverWaypoints.map((w) => [w.uuid, w]));
  const rowByUuid = new Map(values.waypoints.map((row) => [row.uuid, row]));
  /* Reorder is staged locally (dnd fires no request) — when the sequence
     moved, every waypoint gets `order: i + 1` so the server lands on the
     exact final order regardless of how it resequences between PATCHes. */
  const orderChanged = orderedWaypoints.some((w, i) => w.uuid !== serverWaypoints[i]?.uuid);

  const patches: WaypointPatch[] = [];
  for (const [index, waypoint] of orderedWaypoints.entries()) {
    const current = byUuid.get(waypoint.uuid);
    if (!current) continue;
    const patch: UpdateWaypointRequest = {};
    const row = rowByUuid.get(waypoint.uuid);
    if (row) {
      const base = toWaypointRow(current);
      if (row.type !== base.type) patch.type = row.type;
      if (row.place_uuid !== base.place_uuid) patch.place_uuid = row.place_uuid;
      if (row.scheduled_start_date !== base.scheduled_start_date) {
        patch.scheduled_start_date = row.scheduled_start_date || null;
      }
      if (row.scheduled_start_time !== base.scheduled_start_time) {
        patch.scheduled_start_time = row.scheduled_start_time || null;
      }
      if (row.scheduled_end_date !== base.scheduled_end_date) {
        patch.scheduled_end_date = row.scheduled_end_date || null;
      }
      if (row.scheduled_end_time !== base.scheduled_end_time) {
        patch.scheduled_end_time = row.scheduled_end_time || null;
      }
      /* The actuals are one field each on the API, so a change to either half
         re-sends the whole stamp — and the seeded halves are minute-precise, so
         an untouched stamp with seconds on it stays out of the patch. */
      if (row.check_in_date !== base.check_in_date || row.check_in_time !== base.check_in_time) {
        const next = joinWallClock(row.check_in_date, row.check_in_time);
        if (next !== undefined) patch.check_in = next;
      }
      if (
        row.check_out_date !== base.check_out_date ||
        row.check_out_time !== base.check_out_time
      ) {
        const next = joinWallClock(row.check_out_date, row.check_out_time);
        if (next !== undefined) patch.check_out = next;
      }
    }
    if (orderChanged) patch.order = index + 1;
    if (Object.keys(patch).length) patches.push({ waypointUuid: waypoint.uuid, patch });
  }
  return patches;
}
