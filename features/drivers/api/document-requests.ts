import {
  driverDocumentRequestsCancelDriverDocumentRequest,
  driverDocumentRequestsCreateDriverDocumentRequest,
  driverDocumentRequestsListDriverDocumentRequests,
} from "@/shared/api/generated/driver-document-requests/driver-document-requests";
import type {
  DriverDocumentRequestCreate,
  DriverDocumentRequestsListDriverDocumentRequestsParams,
} from "@/shared/api/generated/models";

/**
 * The office asks a driver for a CDL or a medical card; the Rooler Telegram bot
 * delivers the ask and the file comes back into the driver's folder (backend issue
 * #192, §3). Create answers 200 with the existing request when one is already open.
 */
export const driverDocumentRequestsApi = {
  list: (driverUuid: string, params?: DriverDocumentRequestsListDriverDocumentRequestsParams) =>
    driverDocumentRequestsListDriverDocumentRequests(driverUuid, params),
  create: (driverUuid: string, data: DriverDocumentRequestCreate) =>
    driverDocumentRequestsCreateDriverDocumentRequest(driverUuid, data),
  /** 409 when the request was already received or cancelled. */
  cancel: (requestUuid: string) => driverDocumentRequestsCancelDriverDocumentRequest(requestUuid),
};
