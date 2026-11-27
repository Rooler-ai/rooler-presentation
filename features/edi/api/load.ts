import {
  ediGetLoadStatusOptions,
  ediLoadEdiTimeline,
  ediSendInvoiceDocument,
  ediSendLoadStatus,
} from "@/shared/api/generated/edi/edi";
import type {
  EdiTransactionRead,
  LoadEdiTimeline,
  LoadStatusOptions,
  SendInvoiceRequest,
  SendStatusRequest,
} from "@/shared/api/generated/models";

/** Which 214s this load can send, and which already went. */
export const getLoadStatusOptions = (loadUuid: string): Promise<LoadStatusOptions> =>
  ediGetLoadStatusOptions(loadUuid);

/** Explicit action — nothing sends a 214 automatically. Idempotent per milestone. */
export const sendLoadStatus = (
  loadUuid: string,
  data: SendStatusRequest,
): Promise<EdiTransactionRead> => ediSendLoadStatus(loadUuid, data);

export const getLoadEdiTimeline = (loadUuid: string): Promise<LoadEdiTimeline> =>
  ediLoadEdiTimeline(loadUuid);

/**
 * Explicit action, deliberately outside the AR send pipeline — see
 * `features/edi/hooks/use-send-invoice-mutation.ts` for the exported hook.
 * No UI entry point yet (Phase 2 — needs an AR batch-load lookup).
 */
export const sendInvoiceDocument = (
  arBatchLoadUuid: string,
  data: SendInvoiceRequest,
): Promise<EdiTransactionRead> => ediSendInvoiceDocument(arBatchLoadUuid, data);

export const ediLoadApi = {
  getLoadStatusOptions,
  sendLoadStatus,
  getLoadEdiTimeline,
  sendInvoiceDocument,
};
