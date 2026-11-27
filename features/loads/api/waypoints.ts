import {
  waypointsCreateWaypointEndpoint,
  waypointsUpdateWaypointEndpoint,
  waypointsDeleteWaypointEndpoint,
} from "@/shared/api/generated/waypoints/waypoints";
import { placesGetPlace } from "@/shared/api/generated/places/places";
import type { PlaceRead, WaypointCreate, WaypointUpdate } from "@/shared/api/generated/models";
import type { Waypoint, LoadTrip } from "@/features/loads/model/types";

export type CreateWaypointRequest = WaypointCreate;
export type UpdateWaypointRequest = WaypointUpdate;

export type WaypointResponse = Waypoint;

export interface WaypointListResponse {
  success: boolean;
  message: string;
  waypoints: Waypoint[];
  trip?: LoadTrip;
}

export async function createWaypoint(data: CreateWaypointRequest): Promise<WaypointResponse> {
  return waypointsCreateWaypointEndpoint(data) as unknown as Promise<WaypointResponse>;
}

export async function updateWaypoint(
  waypointUuid: string,
  data: UpdateWaypointRequest,
): Promise<WaypointListResponse> {
  return waypointsUpdateWaypointEndpoint(
    waypointUuid,
    data,
  ) as unknown as Promise<WaypointListResponse>;
}

export async function deleteWaypoint(waypointUuid: string): Promise<WaypointListResponse> {
  return waypointsDeleteWaypointEndpoint(waypointUuid) as unknown as Promise<WaypointListResponse>;
}

export async function getPlace(placeUuid: string): Promise<PlaceRead> {
  return placesGetPlace(placeUuid);
}

export const waypointsApi = {
  createWaypoint,
  updateWaypoint,
  deleteWaypoint,
};
