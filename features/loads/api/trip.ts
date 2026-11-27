import {
  tripsCreateNewTrip,
  tripsUpdateExistingTrip,
  tripsAssignResourceToTrip,
  tripsUnassignResourceFromTrip,
  tripsUpdateTripCrew,
  tripsSplitTripEndpoint,
  tripsDispatchTripEndpoint,
  tripsPreviewDispatchTemplateEndpoint,
  tripsGetTripFinancialsEndpoint,
  tripsGetTripSettlementEndpoint,
  tripsAddTripPayEndpoint,
  tripsEditTripPayEndpoint,
  tripsRemoveTripPayEndpoint,
  tripsAddTripAccessoryEndpoint,
  tripsEditTripAccessoryEndpoint,
  tripsRemoveTripAccessoryEndpoint,
  tripsAddTripChargeEndpoint,
  tripsEditTripChargeEndpoint,
  tripsRemoveTripChargeEndpoint,
  tripsMakeTripActiveEndpoint,
  tripsRedirectDriverEndpoint,
  tripsOverrideTripLinehaulEndpoint,
  tripsClearTripLinehaulOverrideEndpoint,
} from "@/shared/api/generated/trips/trips";
import type {
  TripFinancialsRead,
  TripFinancialLine,
  TripPayLineCreate,
  TripPayLineUpdate,
  TripAccessoryLineCreate,
  TripAccessoryLineUpdate,
  TripChargeLineCreate,
  TripChargeLineUpdate,
  TripLinehaul,
  TripLinehaulOverride,
  TripSettlementRead,
} from "@/shared/api/generated/models";
import type {
  TripAssignmentRequest as AssignTripRequest,
  TripAssignmentResponse as AssignTripResponse,
  TripCreate as CreateTripRequest,
  TripCrewUpdateRequest as UpdateTripCrewRequest,
  TripCrewResponse as UpdateTripCrewResponse,
  TripDispatchPreviewResponse as DispatchPreviewResponse,
  TripsPreviewDispatchTemplateEndpointParams as DispatchPreviewParams,
  TripDispatchRequest as DispatchTripRequest,
  TripDispatchResponse as DispatchTripResponse,
  TripRead as Trip,
  TripSplitRequest as SplitTripRequest,
  TripSplitResponse as SplitTripResponse,
  TripUnassignmentRequest as UnassignTripRequest,
  TripUnassignmentResponse as UnassignTripResponse,
  TripUpdate as UpdateTripRequest,
  TripUpdateResponse as UpdateTripResponse,
  MakeTripActiveRequest,
  MakeTripActiveResponse,
  DriverRedirectRequest,
  DriverRedirectResponse,
} from "@/shared/api/generated/models";

export type {
  Trip,
  CreateTripRequest,
  UpdateTripRequest,
  UpdateTripResponse,
  AssignTripRequest,
  AssignTripResponse,
  UnassignTripRequest,
  UnassignTripResponse,
  UpdateTripCrewRequest,
  UpdateTripCrewResponse,
  SplitTripRequest,
  SplitTripResponse,
  DispatchPreviewResponse,
  DispatchPreviewParams,
  DispatchTripRequest,
  DispatchTripResponse,
  TripFinancialsRead,
  TripFinancialLine,
  TripPayLineCreate,
  TripPayLineUpdate,
  TripAccessoryLineCreate,
  TripAccessoryLineUpdate,
  TripChargeLineCreate,
  TripChargeLineUpdate,
  TripLinehaul,
  TripSettlementRead,
  MakeTripActiveRequest,
  MakeTripActiveResponse,
  DriverRedirectRequest,
  DriverRedirectResponse,
};

export async function createTrip(data: CreateTripRequest): Promise<Trip> {
  return tripsCreateNewTrip(data);
}

export async function updateTrip(
  uuid: string,
  data: UpdateTripRequest,
): Promise<UpdateTripResponse> {
  return tripsUpdateExistingTrip(uuid, data);
}

export async function assignTrip(
  uuid: string,
  data: AssignTripRequest,
): Promise<AssignTripResponse> {
  return tripsAssignResourceToTrip(uuid, data);
}

export async function unassignTrip(
  uuid: string,
  data: UnassignTripRequest,
): Promise<UnassignTripResponse> {
  return tripsUnassignResourceFromTrip(uuid, data);
}

/**
 * Whole-crew PUT (BAC-278), preferred over assign/unassign for drivers: always
 * send BOTH slots (null = empty), the result is deterministic (no auto
 * co-driver). Truck/trailer are untouched. Changing the PRIMARY recomputes
 * deadhead miles → driver pay may change, so refresh financials afterwards.
 */
export async function updateTripCrew(
  uuid: string,
  data: UpdateTripCrewRequest,
): Promise<UpdateTripCrewResponse> {
  return tripsUpdateTripCrew(uuid, data);
}

/**
 * One transactional request (BAC-293): synthetic drop/pickup pair at the
 * split location, old trip closed & scoped, continuation trip created with
 * the crew/equipment overrides, per-leg miles/gross recomputed.
 */
export async function splitTrip(uuid: string, data: SplitTripRequest): Promise<SplitTripResponse> {
  return tripsSplitTripEndpoint(uuid, data);
}

/**
 * Render the dispatch message without sending it. `include_fuel_stops` /
 * `include_route_map` mirror the send call's own flags, so the preview shows
 * the message that would actually go out under the dispatcher's choices rather
 * than a fuller one they then don't send.
 */
export async function getDispatchPreview(
  uuid: string,
  params?: DispatchPreviewParams,
): Promise<DispatchPreviewResponse> {
  return tripsPreviewDispatchTemplateEndpoint(uuid, params);
}

/**
 * Send the trip to its driver(s) (`POST /trips/{uuid}/dispatch`). One call,
 * three channels; `attribute_uuid` optionally names the sending chat for
 * telegram (absent = the one chat linked to the primary driver in the caller's
 * Telegram account; several linked → 400 with a sentence) and is ignored by
 * mobile/email. Success flips `dispatched`/`dispatched_at` on the
 * trip — that flag is what surfaces the load in the driver app.
 */
export async function dispatchTrip(
  uuid: string,
  data: DispatchTripRequest,
): Promise<DispatchTripResponse> {
  return tripsDispatchTripEndpoint(uuid, data);
}

/* Manual pay/charge lines of the Driver earnings panel — the dedicated
   AP-connected trip endpoints (shipped 2026-07-24). */
export async function getTripFinancials(uuid: string): Promise<TripFinancialsRead> {
  return tripsGetTripFinancialsEndpoint(uuid);
}

/**
 * The driver payroll line(s) this trip's money landed in (`GET
 * /trips/{uuid}/settlement`) — the Payroll card. Empty until payroll picks the
 * trip up; two entries on a team/relay trip (one per driver).
 */
export async function getTripSettlement(uuid: string): Promise<TripSettlementRead[]> {
  return tripsGetTripSettlementEndpoint(uuid);
}

export async function addTripPayLine(uuid: string, data: TripPayLineCreate) {
  return tripsAddTripPayEndpoint(uuid, data);
}

export async function editTripPayLine(uuid: string, lineUuid: string, data: TripPayLineUpdate) {
  return tripsEditTripPayEndpoint(uuid, lineUuid, data);
}

export async function removeTripPayLine(uuid: string, lineUuid: string) {
  return tripsRemoveTripPayEndpoint(uuid, lineUuid);
}

export async function addTripAccessoryLine(uuid: string, data: TripAccessoryLineCreate) {
  return tripsAddTripAccessoryEndpoint(uuid, data);
}

export async function editTripAccessoryLine(
  uuid: string,
  lineUuid: string,
  data: TripAccessoryLineUpdate,
) {
  return tripsEditTripAccessoryEndpoint(uuid, lineUuid, data);
}

export async function removeTripAccessoryLine(uuid: string, lineUuid: string) {
  return tripsRemoveTripAccessoryEndpoint(uuid, lineUuid);
}

export async function addTripChargeLine(uuid: string, data: TripChargeLineCreate) {
  return tripsAddTripChargeEndpoint(uuid, data);
}

export async function editTripChargeLine(
  uuid: string,
  lineUuid: string,
  data: TripChargeLineUpdate,
) {
  return tripsEditTripChargeEndpoint(uuid, lineUuid, data);
}

export async function removeTripChargeLine(uuid: string, lineUuid: string) {
  return tripsRemoveTripChargeEndpoint(uuid, lineUuid);
}

/**
 * Promote one of a driver's reserved trips to active (`POST
 * /trips/{uuid}/make-active`) — dispatches it and, if the driver already had
 * something dispatched, stands that one back down to reserved.
 */
export async function makeTripActive(
  tripUuid: string,
  data: MakeTripActiveRequest = {},
): Promise<MakeTripActiveResponse> {
  return tripsMakeTripActiveEndpoint(tripUuid, data);
}

/**
 * Pull a driver off the load they're on and put them on another one (`POST
 * /drivers/{uuid}/redirect`) — closes the current trip (mileage intact) and
 * dispatches the destination trip in its place.
 */
export async function redirectDriver(
  driverUuid: string,
  data: DriverRedirectRequest,
): Promise<DriverRedirectResponse> {
  return tripsRedirectDriverEndpoint(driverUuid, data);
}

/**
 * Set a driver's linehaul by hand before the trip reaches a payroll run
 * (BAC-353). The pay is stored as sent and survives every later refresh; the
 * rate fields only record how the figure was reached. Refused with 409
 * `linehaul_included` once the row is on a run — the settlement's own
 * load-line PATCH is the escape hatch from there.
 */
export async function overrideTripLinehaul(
  tripUuid: string,
  data: TripLinehaulOverride,
): Promise<TripLinehaul> {
  return tripsOverrideTripLinehaulEndpoint(tripUuid, data);
}

/** Drop the manual figure and re-price from the contract snapshot. */
export async function clearTripLinehaulOverride(
  tripUuid: string,
  driverUuid: string,
): Promise<TripLinehaul> {
  return tripsClearTripLinehaulOverrideEndpoint(tripUuid, { driver_uuid: driverUuid });
}

export const tripApi = {
  createTrip,
  updateTrip,
  assignTrip,
  unassignTrip,
  updateTripCrew,
  splitTrip,
  getDispatchPreview,
  dispatchTrip,
};
