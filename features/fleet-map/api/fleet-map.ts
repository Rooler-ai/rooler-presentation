import {
  fleetMapGetFleetMapRoute,
  fleetMapGetFleetMapTruckRoute,
} from "@/shared/api/generated/fleet-map/fleet-map";
import type { FleetMapRead, FleetMapTruckDetail } from "@/shared/api/generated/models";

/**
 * Every truck for the map in one unpaginated call. Trucks only — the page has
 * no trailers. Search, dispatcher and status are filtered in the browser, so
 * no other param is sent and a chip click needs no request.
 */
export const listFleetTrucks = (): Promise<FleetMapRead> =>
  fleetMapGetFleetMapRoute({ type: "truck" });

/** One truck's detail readouts, called only when a truck is opened. */
export const getFleetTruckDetail = (truckUuid: string): Promise<FleetMapTruckDetail> =>
  fleetMapGetFleetMapTruckRoute(truckUuid);

export const fleetMapApi = { listFleetTrucks, getFleetTruckDetail };
