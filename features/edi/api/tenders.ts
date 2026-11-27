import {
  ediAcceptTender,
  ediCounterTender,
  ediDeclineTender,
  ediGetTender,
  ediListTenders,
  ediTendersQueryConfig,
} from "@/shared/api/generated/edi/edi";
import type {
  EdiListTendersParams,
  EdiTenderDetailRead,
  PageEdiTenderRead,
  TenderAcceptRequest,
  TenderCounterRequest,
  TenderDeclineRequest,
} from "@/shared/api/generated/models";

export const listEdiTenders = (params?: EdiListTendersParams): Promise<PageEdiTenderRead> =>
  ediListTenders(params);

export const getEdiTendersQueryConfig = () => ediTendersQueryConfig();

export const getEdiTender = (uuid: string): Promise<EdiTenderDetailRead> => ediGetTender(uuid);

/** Creates the Load + Waypoints, queues the 990 'A'. Refuses anything not `pending`. */
export const acceptEdiTender = (
  uuid: string,
  data: TenderAcceptRequest,
): Promise<EdiTenderDetailRead> => ediAcceptTender(uuid, data);

/** No Load is created or touched. Queues the 990 'D'. */
export const declineEdiTender = (
  uuid: string,
  data: TenderDeclineRequest,
): Promise<EdiTenderDetailRead> => ediDeclineTender(uuid, data);

/** Tender stays live — the partner may answer with a fresh 204. Queues the 990 'C'. */
export const counterEdiTender = (
  uuid: string,
  data: TenderCounterRequest,
): Promise<EdiTenderDetailRead> => ediCounterTender(uuid, data);

export const ediTendersApi = {
  listEdiTenders,
  getEdiTendersQueryConfig,
  getEdiTender,
  acceptEdiTender,
  declineEdiTender,
  counterEdiTender,
};
