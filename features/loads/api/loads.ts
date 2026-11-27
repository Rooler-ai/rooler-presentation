import { apiClient } from "@/shared/api/client";
import { API_ENDPOINTS } from "@/shared/config/api-endpoints";
import {
  loadsGetLoads,
  loadsGetLoad,
  loadsGetLoadAr,
  loadsGetLoadStagesEndpoint,
  loadsGetLoadInvoice,
  loadsUpdateExistingLoad,
  loadsCreateLoadAuto,
  loadsChangeLoadStatusEndpoint,
  loadsCreateLoadAutoTelegram,
  loadsCloneExistingLoad,
  loadsReopenLoadEndpoint,
  loadsMarkLoadAsTonuEndpoint,
} from "@/shared/api/generated/loads/loads";
import {
  accountingArBatchesCreateBatch,
  accountingArBatchesListAvailableLoads,
} from "@/shared/api/generated/accounting-—-ar-batches/accounting-—-ar-batches";
import {
  integrationsGetLoadSync,
  integrationsPushLoad,
} from "@/shared/api/generated/integrations/integrations";
import {
  loadsStatusRequestsApproveLoadStatusRequest,
  loadsStatusRequestsRejectLoadStatusRequest,
} from "@/shared/api/generated/loads-—-status-requests/loads-—-status-requests";
import type {
  AccountingArBatchesListAvailableLoadsParams,
  ArBatchCreate,
  ArBatchSummaryRead,
  LoadArStatusRead,
  LoadMarkTonuRequest,
  LoadMarkTonuResponse,
  LoadReopenResponse,
  LoadStagesRead,
  LoadSyncStatusResponse,
  PageArAvailableLoadRead,
} from "@/shared/api/generated/models";
import type {
  Load,
  LoadsListParams,
  LoadsListResponse,
  CreateLoadRequest,
  CreateLoadAutoRequest,
  CreateLoadAutoTelegramRequest,
  CreateLoadAutoTelegramResponse,
  UpdateLoadRequest,
  ChangeLoadStatusRequest,
  ChangeLoadStatusResponse,
} from "@/features/loads/model/types";

export type { LoadsListParams, LoadsListResponse, CreateLoadRequest, CreateLoadAutoRequest };

/**
 * The loads board list. Returns `LoadListRead` rows — a table row, not a load:
 * no trip, no waypoints, no miles/RPM/commodity/timestamps. Those are on
 * `getLoadDetail`. Scope the list through `params.filters` (querykit JSON);
 * the endpoint has no per-entity query params.
 */
export async function listLoads(params: LoadsListParams = {}): Promise<LoadsListResponse> {
  // Бэк отдаёт унифицированный конверт `PageLoadListRead { items, meta }` —
  // нормализуем в локальный плоский `LoadsListResponse`, на который завязаны
  // маппер и хук.
  const page = await loadsGetLoads(params);
  return {
    loads: page.items ?? [],
    total: page.meta?.total ?? 0,
    page: page.meta?.page ?? 1,
    limit: page.meta?.limit ?? 0,
    total_pages: page.meta?.total_pages ?? 0,
    has_next: page.meta?.has_next ?? false,
    has_prev: page.meta?.has_prev ?? false,
  };
}

/**
 * Loads addable to an AR batch — completed loads not attached to any active AR
 * batch line (company-wide). Distinct from `listLoads`: the general
 * `GET /loads` list no longer accepts a `scope` filter, so the AR "add loads to
 * batch" picker must hit the dedicated `/accounting/ar/batches/available-loads`
 * endpoint (permission `ar_batch:read`).
 *
 * Returns the lean `ArAvailableLoadRead` — no trip, so no truck/trailer/miles.
 * Map it with `mapArAvailableLoadToRow`, not the loads-table mapper.
 */
export async function listArAvailableLoads(
  params: AccountingArBatchesListAvailableLoadsParams = {},
): Promise<PageArAvailableLoadRead> {
  return accountingArBatchesListAvailableLoads(params);
}

export async function getLoadDetail(uuid: string): Promise<Load> {
  return loadsGetLoad(uuid) as unknown as Promise<Load>;
}

/**
 * Where the load stands with AR (`GET /loads/{uuid}/ar`): invoice status,
 * invoice number, factoring name, batch uuid. All null until the load is put
 * on an AR batch; a re-invoiced load reports its newest batch line.
 */
export async function getLoadAr(uuid: string): Promise<LoadArStatusRead> {
  return loadsGetLoadAr(uuid);
}

/**
 * The load's end-to-end pipeline (`GET /loads/{uuid}/stages`): seven rungs
 * with display labels and `reached` flags, computed on read. `current` is the
 * furthest rung reached; `invoiced`/`paid` are independent of the physical
 * stages, so the ladder may legitimately show a gap.
 */
export async function getLoadStages(uuid: string): Promise<LoadStagesRead> {
  return loadsGetLoadStagesEndpoint(uuid);
}

/**
 * The load's rendered invoice PAGE as a PDF (viewing — the full factor packet
 * is send-only).
 *
 * `responseType` is forced here because the OpenAPI spec declares the 200 with
 * no content type, so orval typed it `void` and left axios parsing it as text.
 * The AP settlement PDF declares `application/pdf` and generates correctly —
 * once the spec is fixed this override can go.
 */
export async function getLoadInvoicePdf(uuid: string): Promise<Blob> {
  return loadsGetLoadInvoice(uuid, { responseType: "blob" }) as unknown as Promise<Blob>;
}

/**
 * Multipart create (files + load_data JSON). Kept as raw axios because the
 * generated `loadsCreateNewLoad` expects form-urlencoded and does not accept files.
 * `data.company_uuid` travels inside `load_data` (it is a `LoadCreate` field —
 * the form body declares `load_data` alone); the trip and stops created with
 * the load inherit its company.
 */
export async function createLoad(data: CreateLoadRequest, files?: File[]): Promise<Load> {
  const formData = new FormData();
  formData.append("load_data", JSON.stringify(data));
  if (files && files.length > 0) {
    files.forEach((file) => formData.append("files", file));
  }
  const response = await apiClient.post<Load>(API_ENDPOINTS.LOADS.CREATE, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
}

export async function createLoadAuto(data: CreateLoadAutoRequest, files: File[]): Promise<Load> {
  if (!files || files.length === 0) {
    throw new Error("At least one file is required for auto-create load");
  }
  return loadsCreateLoadAuto({
    files,
    broker_uuid: data.broker_uuid,
    driver_uuid: data.driver_uuid,
    // Only present under several companies (`withCompanyUuid`); `customFormData`
    // skips an undefined key.
    ...(data.company_uuid ? { company_uuid: data.company_uuid } : {}),
  } as never) as unknown as Promise<Load>;
}

export async function updateLoad(uuid: string, data: UpdateLoadRequest): Promise<Load> {
  return loadsUpdateExistingLoad(uuid, data as never) as unknown as Promise<Load>;
}

export async function deleteLoad(uuid: string): Promise<void> {
  await apiClient.delete(API_ENDPOINTS.LOADS.DELETE(uuid));
}

/** Copy of the load (waypoints included, trip/status/financials reset to `created`). */
export async function cloneLoad(uuid: string): Promise<Load> {
  return loadsCloneExistingLoad(uuid) as unknown as Promise<Load>;
}

export async function changeLoadStatus(
  load_uuid: string,
  data: ChangeLoadStatusRequest,
): Promise<ChangeLoadStatusResponse> {
  return loadsChangeLoadStatusEndpoint(
    load_uuid,
    data as never,
  ) as unknown as Promise<ChangeLoadStatusResponse>;
}

/**
 * Undo a last stop completed too early (`POST /loads/{uuid}/reopen`, no body).
 * Runs the completion chain backwards in one transaction: the stop goes back
 * to `enroute` with its arrival cleared and becomes the load's current stop
 * again, the trip returns to `enroute`, the load to `in_progress`, the crew is
 * re-pinned and the pending AR line raised at completion is retired.
 *
 * Refused with a 409 once the money has moved on (AR batch, invoice, settled
 * settlement) or a crew member has started another load, and a 400 for a load
 * that is not completed. No age limit otherwise.
 */
export async function reopenLoad(uuid: string): Promise<LoadReopenResponse> {
  return loadsReopenLoadEndpoint(uuid);
}

/**
 * Truck ordered, not used (`POST /loads/{uuid}/mark-as-tonu`) — the broker
 * cancelled after the truck was dispatched and pays a flat fee.
 *
 * One call does the four things that only make sense together: `load.rate`
 * BECOMES the fee (so AR bills the fee, not the original rate, and the
 * accessorial is raised with `adds_to_rate: false` so it is not billed twice),
 * the named trip stops earning a linehaul, a TONU accessorial carries the
 * driver's pay, and the load is completed.
 *
 * `trip_uuid` says which leg stops earning. Omit it and the load's current trip
 * is used — wrong on a relay, where `load.trip` points only at the latest leg,
 * so the caller sends it whenever the load has more than one.
 *
 * Refused with a 400 once the load is completed, cancelled or invoiced (correct
 * the rate directly then), when no trip is dispatched, or when the company has
 * no TONU financial type seeded.
 */
export async function markLoadAsTonu(
  uuid: string,
  data: LoadMarkTonuRequest,
): Promise<LoadMarkTonuResponse> {
  return loadsMarkLoadAsTonuEndpoint(uuid, data);
}

/**
 * The load's standing in every TMS it can be pushed to — one entry per provider
 * offered on this deployment. `connected: false` means the company has not
 * connected it yet; `sync: null` means connected but never pushed.
 */
export async function getLoadSync(loadUuid: string): Promise<LoadSyncStatusResponse> {
  return integrationsGetLoadSync(loadUuid);
}

/**
 * Create the load in one TMS now, or retry a failed push. Idempotent: these
 * APIs create and never update, so a load already there is not sent again
 * (200 instead of 201).
 */
export async function pushLoadToProvider(loadUuid: string, providerKey: string): Promise<void> {
  await integrationsPushLoad(loadUuid, { provider_key: providerKey });
}

export async function createLoadAutoTelegram(
  data: CreateLoadAutoTelegramRequest,
): Promise<CreateLoadAutoTelegramResponse> {
  return loadsCreateLoadAutoTelegram(
    data as never,
  ) as unknown as Promise<CreateLoadAutoTelegramResponse>;
}

/**
 * Approve a driver-initiated status change (`load:approve_status`). No body —
 * the WS `load_status_change_resolved` event drives the refetch that clears
 * `pending_status_change`.
 */
export async function approveStatusRequest(requestUuid: string): Promise<void> {
  await loadsStatusRequestsApproveLoadStatusRequest(requestUuid);
}

/** Reject a driver-initiated status change — same resolution flow as approve. */
export async function rejectStatusRequest(requestUuid: string): Promise<void> {
  await loadsStatusRequestsRejectLoadStatusRequest(requestUuid);
}

export async function createArBatch(
  data: Pick<ArBatchCreate, "load_uuids">,
): Promise<ArBatchSummaryRead> {
  return accountingArBatchesCreateBatch(data as ArBatchCreate);
}

export const loadApi = {
  listLoads,
  getLoadDetail,
  createLoad,
  createLoadAuto,
  createLoadAutoTelegram,
  updateLoad,
  deleteLoad,
  changeLoadStatus,
  reopenLoad,
  markLoadAsTonu,
};

export const loadsApi = {
  listLoads,
  listArAvailableLoads,
  getLoadDetail,
  getLoadAr,
  getLoadStages,
  getLoadInvoicePdf,
  createLoad,
  createLoadAuto,
  createArBatch,
  approveStatusRequest,
  rejectStatusRequest,
};
