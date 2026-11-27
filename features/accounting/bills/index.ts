/**
 * Bills feature (accounts payable — vendor bills) — public API.
 * Import from `@/features/accounting/bills` only; avoid deep imports.
 */
export {
  BillsBatchesTable,
  type BillsBatchesTableProps,
  CreateBillsBatchView,
  type CreateBillsBatchViewProps,
  BillsBatchDetailView,
  type BillsBatchDetailViewProps,
  BillDetailView,
  type BillDetailViewProps,
} from "./ui";

export {
  useInfiniteBillsBatchesQuery,
  useBillsBatchQuery,
  useOwnerBillCandidatesQuery,
  useInfiniteBillsQuery,
  useBillQuery,
  type BillsBatchesQueryParams,
  type OwnerBillCandidatesParams,
  type BillsQueryParams,
} from "./hooks";

export { billsBatchesApi, billsApi, billsBatchesKeys, billsKeys } from "./api";

export { mapBillsBatchToRow, type BillsBatchRow, mapBillToRow, type BillRow } from "./model";
