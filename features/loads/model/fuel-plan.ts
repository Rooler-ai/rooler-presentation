/**
 * The trip fuel plan (`GET /trips/{uuid}/fuel-plan`) in the dispatcher's
 * terms — pure, so the wording and the "which endpoint decides this
 * proposal" rule are testable without rendering anything.
 */

import type {
  AppTrackingSchemasRouteFuelStopRead,
  TripFuelPlanRead,
} from "@/shared/api/generated/models";

export type { TripFuelPlanRead };
/** One stop of a plan — the same row `GET /trips/{uuid}/fuel-stops` returns. */
export type TripFuelPlanStop = AppTrackingSchemasRouteFuelStopRead;

/**
 * Why a plan exists, in the backend handoff's own words. Unknown reasons fall
 * through to `null` — the plan is still shown, just without a cause we would
 * otherwise have to invent.
 */
const REASON_LABELS: Record<string, string> = {
  missed_stop: "Passed a planned stop without fueling",
  low_fuel: "Not enough fuel to reach the next stop",
  unplanned_fuel: "Fueled away from the plan",
  reroute: "New route, new fuel stops",
  route_approved: "New route, new fuel stops",
  route_changed: "Plan updated for the current route",
  dispatcher_save: "Saved with route",
};

export function fuelPlanReasonLabel(reason: string | null | undefined): string | null {
  return (reason && REASON_LABELS[reason]) || null;
}

/**
 * A re-plan made during the trip covers only the road ahead: it starts at
 * `start_route_miles`, where the truck was when it was made. A plan made
 * before the truck set off starts at mile 0 and covers the whole line.
 */
export function isMidTripPlan(plan: Pick<TripFuelPlanRead, "start_route_miles">): boolean {
  return plan.start_route_miles > 0;
}

/**
 * Whether a proposed plan arrived together with a proposed reroute. Those are
 * decided through the reroute (`route/reroute-approve` / `reroute-reject`) —
 * the fuel endpoint refuses them with 409, since their stops sit on a road the
 * truck has not been sent down.
 *
 * The tell is the route version: a fuel-only re-plan is made against the live
 * route, so it shares the active plan's `trip_route_uuid`; a reroute's plan is
 * made against the proposed route. With no live plan to compare against,
 * `reason: reroute` is the only signal left.
 */
export function isRerouteBundledPlan(
  plan: Pick<TripFuelPlanRead, "trip_route_uuid" | "reason">,
  activeRouteUuid: string | null | undefined,
): boolean {
  if (activeRouteUuid) return plan.trip_route_uuid !== activeRouteUuid;
  return plan.reason === "reroute";
}

/** What the header pill's tooltip needs from the live plan. */
export interface FuelPlanHeader {
  /** `constrained` — planned from the truck's real tank reading. */
  tankAware: boolean;
  /** The mpg the plan was computed with. */
  mpg: number | null;
  /** Gallons estimated on arrival. **Negative is meaningful**, not a bug. */
  fuelAtDestination: number | null;
  /** Tank when planned; null on a `simple` plan. */
  startGallons: number | null;
  /** Mile on the route line the plan starts from — null when it covers the whole route. */
  startRouteMiles: number | null;
  routeTotalMiles: number;
  /** The reason, already worded for the dispatcher; null when unrecognised. */
  reasonLabel: string | null;
  /** When the plan went live. */
  activatedAt: string | null;
}

export function toFuelPlanHeader(plan: TripFuelPlanRead): FuelPlanHeader {
  return {
    tankAware: plan.mode === "constrained",
    mpg: Number.isFinite(plan.mpg) ? plan.mpg : null,
    fuelAtDestination: plan.fuel_at_destination ?? null,
    startGallons: plan.start_gallons ?? null,
    startRouteMiles: isMidTripPlan(plan) ? plan.start_route_miles : null,
    routeTotalMiles: plan.route_total_miles,
    reasonLabel: fuelPlanReasonLabel(plan.reason),
    activatedAt: plan.activated_at ?? null,
  };
}
