import {
  grossBoardsGetGrossBoards,
  grossBoardsCreateNewGrossBoardEvent,
  grossBoardsGetGrossBoardStatsEndpoint,
  grossBoardsUpdateExistingGrossBoardEvent,
  grossBoardsDeleteExistingGrossBoardEvent,
} from "@/shared/api/generated/gross-boards/gross-boards";
import { getGrossBoardSettings, putGrossBoardSettings } from "@/entities/gross-board";
import type {
  ListGrossBoardParams,
  ListGrossBoardResponse,
  CreateGrossBoardEventRequest,
  UpdateGrossBoardEventRequest,
  GrossBoardEventResponse,
  GrossBoardStatsParams,
  GrossBoardStatsResponse,
} from "@/entities/gross-board/model/types";

export async function listGrossBoard(
  params: ListGrossBoardParams,
): Promise<ListGrossBoardResponse> {
  return grossBoardsGetGrossBoards(params as never) as unknown as Promise<ListGrossBoardResponse>;
}

/**
 * A day on the board. `data.company_uuid` is normally left out: the backend
 * writes the entry in the primary driver's company, which is the row's.
 */
export async function createGrossBoardEvent(
  data: CreateGrossBoardEventRequest,
): Promise<GrossBoardEventResponse> {
  return grossBoardsCreateNewGrossBoardEvent(
    data as never,
  ) as unknown as Promise<GrossBoardEventResponse>;
}

export async function updateGrossBoardEvent(
  event_uuid: string,
  data: UpdateGrossBoardEventRequest,
): Promise<GrossBoardEventResponse> {
  return grossBoardsUpdateExistingGrossBoardEvent(
    event_uuid,
    data as never,
  ) as unknown as Promise<GrossBoardEventResponse>;
}

export async function deleteGrossBoardEvent(event_uuid: string): Promise<void> {
  await grossBoardsDeleteExistingGrossBoardEvent(event_uuid);
}

export async function getStats(params: GrossBoardStatsParams): Promise<GrossBoardStatsResponse> {
  return grossBoardsGetGrossBoardStatsEndpoint(
    params as never,
  ) as unknown as Promise<GrossBoardStatsResponse>;
}

/**
 * The per-company gross-board targets — one wrapper, kept in the entity (its
 * store calls it too). Name the company under several selected companies.
 */
export const getSettings = getGrossBoardSettings;
export const updateSettings = putGrossBoardSettings;

export const grossBoardApi = {
  listGrossBoard,
  createGrossBoardEvent,
  updateGrossBoardEvent,
  deleteGrossBoardEvent,
  getStats,
  getSettings,
  updateSettings,
};
