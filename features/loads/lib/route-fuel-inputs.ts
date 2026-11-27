import {
  RoutePreviewRequestFuelPlanFrom,
  type FuelNetworkRead,
  type RoutePreviewRequest,
} from "@/shared/api/generated/models";

/** Where the plan starts: at the truck (the backend's default) or the first stop. */
export type FuelPlanFrom = NonNullable<RoutePreviewRequest["fuel_plan_from"]>;

export const FUEL_PLAN_FROM = RoutePreviewRequestFuelPlanFrom;

/**
 * What the Routing page's Fuel plan card asks the planner for. One shape for
 * both the preview and the save: the saved plan has to be priced with exactly
 * the inputs of the preview the dispatcher approved, so the two requests are
 * built from the same object rather than kept in step by hand.
 */
export interface RouteFuelInputs {
  /** The Fuel plan switch — off means no plan is priced at all. */
  includeFuelPlan: boolean;
  /** null → the backend's 6.5 MPG default. */
  mpgOverride: number | null;
  /** Chain ids from `GET /fuel/networks`; empty → every network. */
  networks: string[];
  /**
   * Fuel in the tank now, in the unit the `%` / `#` toggle shows. null → the
   * truck's ELD reading.
   */
  currentLevel: { unit: "pct" | "gal"; value: number | null };
  /** Never plan the tank below this % of capacity, 0–50. null → 0. */
  safetyPct: number | null;
  /**
   * `current_location` plans from the truck — the drive to the route, and on
   * a running trip only what is left of it. `first_stop` plans the whole route
   * from pickup (quotes, planning ahead). The backend falls back to the first
   * stop on its own when the truck's position is missing or over 6 h old.
   */
  planFrom: FuelPlanFrom;
  /**
   * Gallon sizes a stop may buy, at most two; anything bigger fills the tank.
   * Empty → the backend's 50 / 100.
   */
  purchaseSteps: number[];
  /** "Any amount": no sizes at all, each stop buys exactly what the plan needs. */
  anyAmount: boolean;
  /** At most this many gallons per stop in a state (`{ CA: 50 }`) — buy just enough to get out. */
  stateMaxGallons: Record<string, number>;
  /** States the truck enters with a full tank, whatever the price before them. */
  fillBeforeStates: string[];
  /**
   * Never buy in the areas with no truck stops (ME, VT, Michigan's Upper
   * Peninsula, northern Wisconsin) and enter them full.
   */
  skipNoStationAreas: boolean;
}

/** The backend's own purchase sizes: 50, 100 or whatever fills the tank. */
export const DEFAULT_PURCHASE_STEPS: readonly number[] = [50, 100];

/** How many purchase sizes the card takes. */
export const MAX_PURCHASE_STEPS = 2;

export const DEFAULT_ROUTE_FUEL_INPUTS: RouteFuelInputs = {
  includeFuelPlan: false,
  mpgOverride: null,
  networks: [],
  currentLevel: { unit: "pct", value: null },
  safetyPct: null,
  planFrom: RoutePreviewRequestFuelPlanFrom.current_location,
  purchaseSteps: [...DEFAULT_PURCHASE_STEPS],
  anyAmount: false,
  stateMaxGallons: {},
  fillBeforeStates: [],
  skipNoStationAreas: true,
};

type FuelRequestFields = Pick<
  RoutePreviewRequest,
  | "include_fuel_plan"
  | "fuel_mpg_override"
  | "fuel_networks"
  | "fuel_current_pct"
  | "fuel_current_gallons"
  | "fuel_safety_pct"
  | "fuel_plan_from"
  | "fuel_purchase_steps"
  | "fuel_state_max_gallons"
  | "fuel_fill_before_states"
  | "fuel_skip_no_station_areas"
>;

/**
 * The fuel half of a route-preview / route-save body.
 *
 * With the switch off only `include_fuel_plan: false` goes out. The other
 * inputs stay on screen (the card just collapses), but sending them would
 * re-key nothing and could only confuse a reader of the request.
 *
 * Exactly one of `fuel_current_pct` / `fuel_current_gallons` is sent: the
 * backend lets gallons win when both arrive, so sending the other unit's stale
 * number would be a silent no-op at best.
 *
 * The purchase sizes: "Any amount" is `[]`, the backend's "no sizes". The
 * backend's own 50 / 100 — as chips, or no chips at all — is left out, so the
 * two spell one request and removing the default chips re-prices nothing. The
 * no-station switch always goes out. An empty state map or state list is left
 * out — the same as no rule.
 */
/** Sizes the backend would not pick on its own, else null (its 50 / 100). */
const customSteps = (steps: number[]): number[] | null =>
  steps.length && steps.join() !== DEFAULT_PURCHASE_STEPS.join() ? steps : null;

export function toFuelRequestFields(fuel: RouteFuelInputs): FuelRequestFields {
  if (!fuel.includeFuelPlan) return { include_fuel_plan: false };
  const { unit, value } = fuel.currentLevel;
  return {
    include_fuel_plan: true,
    fuel_mpg_override: fuel.mpgOverride,
    fuel_networks: fuel.networks.length ? fuel.networks : null,
    fuel_current_pct: unit === "pct" ? value : null,
    fuel_current_gallons: unit === "gal" ? value : null,
    fuel_safety_pct: fuel.safetyPct,
    fuel_plan_from: fuel.planFrom,
    fuel_purchase_steps: fuel.anyAmount ? [] : customSteps(fuel.purchaseSteps),
    fuel_state_max_gallons: Object.keys(fuel.stateMaxGallons).length ? fuel.stateMaxGallons : null,
    // Sorted: picking CA then NY is the same rule as NY then CA, so it must
    // not re-key the preview and re-price every option.
    fuel_fill_before_states: fuel.fillBeforeStates.length
      ? [...fuel.fillBeforeStates].sort()
      : null,
    fuel_skip_no_station_areas: fuel.skipNoStationAreas,
  };
}

/**
 * Parses a committed number box: blank → null (use the backend's default),
 * anything that is not a number in range → `undefined` so the caller can put
 * the last accepted value back instead of sending a 422.
 */
export function parseFuelNumber(
  raw: string,
  { min, max, allowZero }: { min?: number; max?: number; allowZero: boolean },
): number | null | undefined {
  const text = raw.trim();
  if (text === "") return null;
  const value = Number(text);
  if (!Number.isFinite(value)) return undefined;
  if (allowZero ? value < 0 : value <= 0) return undefined;
  if (min !== undefined && value < min) return undefined;
  if (max !== undefined && value > max) return undefined;
  return value;
}

/**
 * The company's fuel stops catalog has nothing in it yet (`GET /fuel/networks`
 * came back with no stations). Fuel stops are per company and start empty, so
 * the planner finds no stops until the company imports its own. Undefined
 * (still loading, or no `fuel_stop:read`) is not "empty".
 */
export function hasNoFuelStops(
  networks: readonly Pick<FuelNetworkRead, "stations">[] | undefined,
): boolean {
  return networks !== undefined && networks.every((network) => network.stations === 0);
}
