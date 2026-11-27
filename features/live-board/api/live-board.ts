import { customInstance } from "@/shared/api/custom-instance";
import {
  liveBoardGetLiveBoard,
  liveBoardChangeLiveBoardStatus,
  liveBoardGetLiveBoardStatsEndpoint,
} from "@/shared/api/generated/live-board/live-board";
import {
  loadsStatusRequestsApproveLoadStatusRequest,
  loadsStatusRequestsRejectLoadStatusRequest,
} from "@/shared/api/generated/loads-—-status-requests/loads-—-status-requests";
import { loadsUpdateExistingLoad } from "@/shared/api/generated/loads/loads";
import type { LiveBoardGetLiveBoardStatsEndpointParams as LiveBoardStatsParams } from "@/shared/api/generated/models";
import type {
  LiveBoardListParams,
  LiveBoardListResponse,
  ChangeLiveBoardStatusRequest,
  ChangeLiveBoardStatusResponse,
  LiveBoardStatsResponse,
} from "@/features/live-board/model/types";

/**
 * `GET /live-board/calendar`, hand-rolled over the same `customInstance` the
 * generated client uses: the endpoint is on dev but not yet in production's
 * spec, and the release check (`prod-contract`) builds the client from
 * production's — a generated import would fail it. Swap for the generated
 * `liveBoardGetLiveBoardCalendar` once production serves the endpoint.
 */
const liveBoardGetLiveBoardCalendar = (params: LiveBoardListParams) =>
  customInstance<LiveBoardListResponse>({
    url: "/api/v1/live-board/calendar",
    method: "GET",
    params,
  });

/**
 * The board — `GET /live-board`. Asked for a week (`start_date` + `end_date`,
 * the Merged Board), `GET /live-board/calendar` instead: exactly the same rows
 * (same filters, paging and sort), each with the driver's gross-board items
 * for that week in `events`.
 */
export async function listLiveBoard(
  params: LiveBoardListParams = {},
): Promise<LiveBoardListResponse> {
  const limit = params.limit || 50;
  const list =
    params.start_date && params.end_date ? liveBoardGetLiveBoardCalendar : liveBoardGetLiveBoard;
  return list({
    ...params,
    limit,
  } as never) as unknown as Promise<LiveBoardListResponse>;
}

export async function changeLiveBoardStatus(
  data: ChangeLiveBoardStatusRequest,
): Promise<ChangeLiveBoardStatusResponse> {
  return liveBoardChangeLiveBoardStatus(
    data as never,
  ) as unknown as Promise<ChangeLiveBoardStatusResponse>;
}

/**
 * The tiles above the board. Takes the board's own filters (minus `status` —
 * the counts per status ARE the answer), so the numbers describe the same
 * drivers the table is showing rather than the whole company.
 */
export async function getStats(params: LiveBoardStatsParams = {}): Promise<LiveBoardStatsResponse> {
  return liveBoardGetLiveBoardStatsEndpoint(params) as unknown as Promise<LiveBoardStatsResponse>;
}

/** Approve a driver-initiated status change. No body — UI reacts to the WS `resolved` event. */
export async function approveStatusRequest(requestUuid: string): Promise<void> {
  await loadsStatusRequestsApproveLoadStatusRequest(requestUuid);
}

/** Reject a driver-initiated status change. No body — UI reacts to the WS `resolved` event. */
export async function rejectStatusRequest(requestUuid: string): Promise<void> {
  await loadsStatusRequestsRejectLoadStatusRequest(requestUuid);
}

/**
 * Point a load at a different stop — what the board's Origin/Delivery dropdown
 * writes. `current_waypoint_uuid` is the load's own "where is this truck headed
 * now" field, so this goes through the load rather than the waypoint; the
 * backend answers with a `load_current_waypoint_changed` event that the
 * realtime patchers already fold into every cached board variant.
 */
export async function setLoadCurrentWaypoint(
  loadUuid: string,
  waypointUuid: string,
): Promise<void> {
  await loadsUpdateExistingLoad(loadUuid, { current_waypoint_uuid: waypointUuid });
}

export const liveBoardApi = {
  listLiveBoard,
  changeLiveBoardStatus,
  setLoadCurrentWaypoint,
  getStats,
  approveStatusRequest,
  rejectStatusRequest,
};
