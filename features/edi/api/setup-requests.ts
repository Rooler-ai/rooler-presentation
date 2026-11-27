import {
  ediCancelSetupRequest,
  ediCreateSetupRequest,
  ediGetSetupRequest,
  ediListSetupRequests,
  ediSetSetupRequestStatus,
  ediSetupRequestsQueryConfig,
  ediUpdateSetupRequest,
} from "@/shared/api/generated/edi/edi";
import type {
  EdiListSetupRequestsParams,
  EdiSetupRequestCreate,
  EdiSetupRequestDetailRead,
  EdiSetupRequestStatusUpdate,
  EdiSetupRequestUpdate,
  PageEdiSetupRequestRead,
} from "@/shared/api/generated/models";

export const listEdiSetupRequests = (
  params?: EdiListSetupRequestsParams,
): Promise<PageEdiSetupRequestRead> => ediListSetupRequests(params);

export const getEdiSetupRequestsQueryConfig = () => ediSetupRequestsQueryConfig();

export const getEdiSetupRequest = (uuid: string): Promise<EdiSetupRequestDetailRead> =>
  ediGetSetupRequest(uuid);

export const createEdiSetupRequest = (
  data: EdiSetupRequestCreate,
): Promise<EdiSetupRequestDetailRead> => ediCreateSetupRequest(data);

export const updateEdiSetupRequest = (
  uuid: string,
  data: EdiSetupRequestUpdate,
): Promise<EdiSetupRequestDetailRead> => ediUpdateSetupRequest(uuid, data);

/** Withdraw — sets `cancelled`, does not soft-delete the record. */
export const cancelEdiSetupRequest = (uuid: string): Promise<void> => ediCancelSetupRequest(uuid);

/** Staff-side transition through the onboarding ladder. */
export const setEdiSetupRequestStatus = (
  uuid: string,
  data: EdiSetupRequestStatusUpdate,
): Promise<EdiSetupRequestDetailRead> => ediSetSetupRequestStatus(uuid, data);

export const ediSetupRequestsApi = {
  listEdiSetupRequests,
  getEdiSetupRequestsQueryConfig,
  getEdiSetupRequest,
  createEdiSetupRequest,
  updateEdiSetupRequest,
  cancelEdiSetupRequest,
  setEdiSetupRequestStatus,
};
