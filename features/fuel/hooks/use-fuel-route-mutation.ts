import { useMutation } from "@tanstack/react-query";
import { fuelApi } from "../api/fuel";
import type { FuelRouteRequest } from "../model/fuel";

export function usePlanFuelRouteMutation() {
  return useMutation({
    mutationFn: (req: FuelRouteRequest) => fuelApi.planFuelRoute(req),
  });
}
