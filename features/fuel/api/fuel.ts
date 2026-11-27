import {
  fuelListFuelStops,
  fuelGenerateFuelRoute,
  fuelListFuelStopPriceHistory,
} from "@/shared/api/generated/fuel/fuel";
import type {
  FuelListFuelStopPriceHistoryParams,
  FuelRouteRequest,
  FuelRouteResponse,
  FuelStopListResponse,
  PageFuelPriceRead,
} from "@/shared/api/generated/models";
import type { FuelStopsListParams } from "../model/fuel";

async function listFuelStops(params?: FuelStopsListParams): Promise<FuelStopListResponse> {
  return fuelListFuelStops((params ?? {}) as never);
}

async function planFuelRoute(body: FuelRouteRequest): Promise<FuelRouteResponse> {
  return fuelGenerateFuelRoute(body);
}

async function listPriceHistory(
  uuid: string,
  params?: FuelListFuelStopPriceHistoryParams,
): Promise<PageFuelPriceRead> {
  return fuelListFuelStopPriceHistory(uuid, params);
}

export const fuelApi = {
  listFuelStops,
  planFuelRoute,
  listPriceHistory,
};
