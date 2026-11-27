import {
  ediEdiTransactionsQueryConfig,
  ediGetEdiTransaction,
  ediListEdiTransactions,
  ediRefreshEdiTransaction,
  ediRetryEdiTransaction,
} from "@/shared/api/generated/edi/edi";
import type {
  EdiListEdiTransactionsParams,
  EdiTransactionDetailRead,
  PageEdiTransactionRead,
} from "@/shared/api/generated/models";

export const listEdiTransactions = (
  params?: EdiListEdiTransactionsParams,
): Promise<PageEdiTransactionRead> => ediListEdiTransactions(params);

export const getEdiTransactionsQueryConfig = () => ediEdiTransactionsQueryConfig();

export const getEdiTransaction = (uuid: string): Promise<EdiTransactionDetailRead> =>
  ediGetEdiTransaction(uuid);

/** Re-polls Orderful for the three mirrored tracks. Inline, idempotent. */
export const refreshEdiTransaction = (uuid: string): Promise<EdiTransactionDetailRead> =>
  ediRefreshEdiTransaction(uuid);

/** Re-queues our own processing. Async — `202`, re-fetch rather than expect a body. */
export const retryEdiTransaction = (uuid: string): Promise<unknown> => ediRetryEdiTransaction(uuid);

export const ediTransactionsApi = {
  listEdiTransactions,
  getEdiTransactionsQueryConfig,
  getEdiTransaction,
  refreshEdiTransaction,
  retryEdiTransaction,
};
