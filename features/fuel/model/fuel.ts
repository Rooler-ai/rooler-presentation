import type {
  AppFuelPlanningSchemasFuelFuelStopRead,
  CompanySummary,
  RouteCorridorStopRead,
} from "@/shared/api/generated/models";

// Re-export DTO types (mapped from generated names) so feature consumers can
// import from one place.
export type {
  AppFuelPlanningSchemasFuelFuelStopRead as FuelStop,
  FuelStopListResponse as FuelStopsListResponse,
  FuelRouteRequest,
  RouteStopSummary as FuelRouteStop,
  FuelDecisionRead as FuelRouteDecision,
  RouteCorridorStopRead as FuelRouteAllStop,
  FuelRouteResponse,
} from "@/shared/api/generated/models";

export interface FuelStopsListParams {
  /** 2-letter state code, e.g. TX, CA */
  state?: string | null;
  /** Chain identifier: loves, pilot, ta */
  chain?: string | null;
  /** Search station name, city, or address */
  search?: string | null;
  /** Default: 1, minimum: 1 */
  page?: number;
  /** Default: 50, min: 1, max: 200 */
  page_size?: number;
  /** Sort field: station_name, city, state, price, price_updated_at. Default: state */
  sort_by?: string;
  /** Sort direction: asc or desc. Default: asc */
  sort_order?: "asc" | "desc";
}

// FuelRouteWaypoint is a compatible local alias used by feature internals.
export interface FuelRouteWaypoint {
  lat: number;
  lng: number;
}

// ---------------------------------------------------------------------------
// Domain row type
// ---------------------------------------------------------------------------

export interface FuelStopRow {
  uuid: string;
  fuelStopId: string;
  stationName: string;
  chain: string;
  streetAddress: string;
  city: string;
  state: string;
  zip: string;
  /** null = no price observed yet (imported stops join prices via LEFT JOIN) */
  currentPrice: number | null;
  priceUpdatedAt: string;
  lat: number;
  lng: number;
  /** The company the stop belongs to (stops are per company); null on a planner projection. */
  company: CompanySummary | null;
}

// ---------------------------------------------------------------------------
// Mappers DTO → domain
// ---------------------------------------------------------------------------

export function mapFuelStopToRow(stop: AppFuelPlanningSchemasFuelFuelStopRead): FuelStopRow {
  return {
    uuid: stop.uuid,
    fuelStopId: stop.fuel_stop_id,
    stationName: stop.station_name,
    chain: stop.chain ?? "",
    streetAddress: stop.street_address ?? "",
    city: stop.city ?? "",
    state: stop.state ?? "",
    zip: stop.zip ?? "",
    currentPrice: stop.current_price ?? null,
    priceUpdatedAt: stop.price_updated_at ?? "",
    lat: stop.lat ?? 0,
    lng: stop.lng ?? 0,
    company: stop.company ?? null,
  };
}

export function mapRouteStopToRow(stop: RouteCorridorStopRead): FuelStopRow {
  return {
    uuid: stop.fuel_stop_id,
    fuelStopId: stop.fuel_stop_id,
    stationName: stop.station_name,
    chain: stop.chain ?? "",
    streetAddress: stop.street_address ?? "",
    city: stop.city,
    state: stop.state,
    zip: "",
    currentPrice: stop.cpg,
    priceUpdatedAt: stop.price_updated_at ?? "",
    lat: stop.lat,
    lng: stop.lng,
    company: null,
  };
}
