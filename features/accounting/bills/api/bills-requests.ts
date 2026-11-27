/**
 * Thin wrappers around the orval-generated Bills endpoints (batches, bills, and
 * bill children). No UI/toasts/state — hooks call these and own cache/feedback.
 * Re-shaped to a short, feature-local vocabulary so the rest of the slice never
 * imports the long generated symbols directly.
 */
import {
  accountingBillsBatchesList,
  accountingBillsBatchesCreate,
  accountingBillsBatchesGet,
  accountingBillsBatchesPatch,
  accountingBillsBatchesDelete,
  accountingBillsBatchesTransition,
  accountingBillsBatchesPdf,
  accountingBillsBatchesListVendors,
} from "@/shared/api/generated/accounting-—-bills-batches/accounting-—-bills-batches";
import {
  accountingBillsListInBatch,
  accountingBillsCreateInBatch,
  accountingBillsGet,
  accountingBillsPatch,
  accountingBillsDelete,
  accountingBillsTransition,
  accountingBillsPdf,
  accountingBillsTotals,
  accountingBillsUnlockBill,
} from "@/shared/api/generated/accounting-—-bills/accounting-—-bills";
import {
  accountingBillsChildrenListLineItems,
  accountingBillsChildrenCreateLineItem,
  accountingBillsChildrenUpdateLineItem,
  accountingBillsChildrenDeleteLineItem,
  accountingBillsChildrenAttachLineItem,
  accountingBillsChildrenListDeductions,
  accountingBillsChildrenCreateDeduction,
  accountingBillsChildrenUpdateDeduction,
  accountingBillsChildrenDeleteDeduction,
  accountingBillsChildrenAttachDeduction,
  accountingBillsChildrenListStatementLinks,
  accountingBillsChildrenCreateStatementLink,
  accountingBillsChildrenDeleteStatementLink,
  accountingBillsChildrenListBalanceLinks,
  accountingBillsChildrenCreateBalanceLink,
  accountingBillsChildrenDeleteBalanceLink,
  accountingBillsChildrenBalanceCandidates,
  accountingBillsChildrenUnbilledCandidates,
} from "@/shared/api/generated/accounting-—-bills-children/accounting-—-bills-children";
import type {
  AccountingBillsBatchesListParams,
  AccountingBillsBatchesListVendorsParams,
  AccountingBillsListInBatchParams,
  BillCreate,
  BillDeductionCreate,
  BillDeductionUpdate,
  BillBalanceLinkCreate,
  BillLineItemCreate,
  BillLineItemUpdate,
  BillStatementLinkCreate,
  BillStatusChange,
  BillUpdate,
  BillsBatchCreate,
  BillsBatchStatusChange,
  BillsBatchUpdate,
} from "@/shared/api/generated/models";

export type BillsBatchesListParams = AccountingBillsBatchesListParams;
export type BillsListInBatchParams = AccountingBillsListInBatchParams;
export type BillsBatchesListVendorsParams = AccountingBillsBatchesListVendorsParams;

export const billsBatchesApi = {
  list: (params: BillsBatchesListParams = {}) => accountingBillsBatchesList(params),
  create: (data: BillsBatchCreate) => accountingBillsBatchesCreate(data),
  get: (batchUuid: string) => accountingBillsBatchesGet(batchUuid),
  patch: (batchUuid: string, data: BillsBatchUpdate) =>
    accountingBillsBatchesPatch(batchUuid, data),
  remove: (batchUuid: string) => accountingBillsBatchesDelete(batchUuid),
  transition: (batchUuid: string, data: BillsBatchStatusChange) =>
    accountingBillsBatchesTransition(batchUuid, data),
  pdf: (batchUuid: string) => accountingBillsBatchesPdf(batchUuid),
  listVendors: (params: BillsBatchesListVendorsParams) => accountingBillsBatchesListVendors(params),
};

export const billsApi = {
  listInBatch: (batchUuid: string, params: BillsListInBatchParams = {}) =>
    accountingBillsListInBatch(batchUuid, params),
  create: (batchUuid: string, data: BillCreate) => accountingBillsCreateInBatch(batchUuid, data),
  get: (billUuid: string) => accountingBillsGet(billUuid),
  patch: (billUuid: string, data: BillUpdate) => accountingBillsPatch(billUuid, data),
  remove: (billUuid: string) => accountingBillsDelete(billUuid),
  transition: (billUuid: string, data: BillStatusChange) =>
    accountingBillsTransition(billUuid, data),
  pdf: (billUuid: string) => accountingBillsPdf(billUuid),
  totals: (billUuid: string) => accountingBillsTotals(billUuid),
  /** Release a freeze without touching status — retract is the move when the
   * figures must change; this is for when the freeze is the only thing in
   * the way. A no-op if nothing is locked. */
  unlock: (billUuid: string) => accountingBillsUnlockBill(billUuid),
};

export const billLineItemsApi = {
  list: (billUuid: string) => accountingBillsChildrenListLineItems(billUuid),
  create: (billUuid: string, data: BillLineItemCreate) =>
    accountingBillsChildrenCreateLineItem(billUuid, data),
  update: (billUuid: string, itemUuid: string, data: BillLineItemUpdate) =>
    accountingBillsChildrenUpdateLineItem(billUuid, itemUuid, data),
  remove: (billUuid: string, itemUuid: string) =>
    accountingBillsChildrenDeleteLineItem(billUuid, itemUuid),
  /** Put an unbilled (never-swept or detached) line item onto this bill. */
  attach: (billUuid: string, itemUuid: string) =>
    accountingBillsChildrenAttachLineItem(billUuid, itemUuid),
};

export const billDeductionsApi = {
  list: (billUuid: string) => accountingBillsChildrenListDeductions(billUuid),
  create: (billUuid: string, data: BillDeductionCreate) =>
    accountingBillsChildrenCreateDeduction(billUuid, data),
  update: (billUuid: string, dedUuid: string, data: BillDeductionUpdate) =>
    accountingBillsChildrenUpdateDeduction(billUuid, dedUuid, data),
  remove: (billUuid: string, dedUuid: string) =>
    accountingBillsChildrenDeleteDeduction(billUuid, dedUuid),
  /** Put an unbilled (never-swept or detached) deduction onto this bill. */
  attach: (billUuid: string, dedUuid: string) =>
    accountingBillsChildrenAttachDeduction(billUuid, dedUuid),
};

/**
 * This bill's vendor's line items and deductions raised before any bill picked
 * them up — a row raised by a work order/claim/inspection compensation before
 * a bill existed, or one detached back out via the line-item/deduction
 * DELETE endpoints. What `AttachLineItemPanel`/`AttachDeductionPanel` list.
 */
export const billUnbilledCandidatesApi = {
  list: (billUuid: string) => accountingBillsChildrenUnbilledCandidates(billUuid),
};

export const billStatementLinksApi = {
  list: (billUuid: string) => accountingBillsChildrenListStatementLinks(billUuid),
  create: (billUuid: string, data: BillStatementLinkCreate) =>
    accountingBillsChildrenCreateStatementLink(billUuid, data),
  remove: (billUuid: string, linkUuid: string) =>
    accountingBillsChildrenDeleteStatementLink(billUuid, linkUuid),
};

export const billBalanceLinksApi = {
  list: (billUuid: string) => accountingBillsChildrenListBalanceLinks(billUuid),
  create: (billUuid: string, data: BillBalanceLinkCreate) =>
    accountingBillsChildrenCreateBalanceLink(billUuid, data),
  remove: (billUuid: string, linkUuid: string) =>
    accountingBillsChildrenDeleteBalanceLink(billUuid, linkUuid),
  /** This bill's vendor's open balances and what each would contribute — the
   * vendor twin of the driver rail's includable-installments list. */
  candidates: (billUuid: string) => accountingBillsChildrenBalanceCandidates(billUuid),
};
