/**
 * Work Orders feature — public API. Import from `@/features/work-orders` only.
 */
export {
  WorkOrdersTable,
  type WorkOrdersTableProps,
  WorkOrderLineItemsTable,
  type WorkOrderLineItemsTableProps,
  WorkOrderDetailView,
  type WorkOrderDetailViewProps,
} from "./ui";
export {
  useInfiniteWorkOrdersQuery,
  useInfiniteWorkOrderLineItemsQuery,
  type WorkOrderLineItemsQueryParams,
  useWorkOrderDetailQuery,
  useCreateWorkOrderMutation,
  useCreateWorkOrderAutoMutation,
  useUpdateWorkOrderMutation,
  useDeleteWorkOrderMutation,
  useApproveWorkOrderMutation,
  type WorkOrdersQueryParams,
} from "./hooks";
export { workOrdersKeys } from "./api";
export {
  autoWorkOrderFormDefaults,
  autoWorkOrderFormSchema,
  workOrderFormDefaults,
  workOrderFormSchema,
  workOrderFormValuesToCreate,
  emptyWorkOrderLineItem,
  type AutoWorkOrderFormValues,
  type WorkOrderFormValues,
  type WorkOrderLineItemFormValues,
} from "./model/work-order-form-schema";
export {
  getWorkOrderUnitUnresolvedError,
  type WorkOrderAutoFieldResolution,
  type WorkOrderUnitUnresolvedError,
} from "./model/auto-create-error";
export {
  computeCharge,
  computeLineItemTotal,
  computeLinesSubtotal,
  totalsDisagree,
} from "./lib/line-item-math";
export { formatWoMoney } from "./lib/formatters";
export {
  WORK_ORDER_TABS,
  isWorkOrderTabValue,
  workOrderTabClauses,
  type WorkOrderTabValue,
  type WorkOrderTabClause,
  WORK_ORDER_STATUS_CONFIG,
  WORK_ORDER_PRIORITY_CONFIG,
  WORK_ORDER_PAYMENT_STATUS_CONFIG,
  getWorkOrderPaymentStatusInfo,
  WORK_ORDER_TYPE_OPTIONS,
  PAYMENT_TYPE_OPTIONS,
  LINE_ITEM_KIND_OPTIONS,
  getWorkOrderStatusInfo,
  getWorkOrderTypeLabel,
  getPaymentTypeLabel,
  mapApiWorkOrderToRow,
  type WorkOrderRow,
  mapApiLineItemToRow,
  type WorkOrderLineItemRow,
} from "./model";
export { WorkOrderPriority, WorkOrderPaymentStatus } from "./model/types";
export type {
  WorkOrderRead,
  WorkOrderCreate,
  WorkOrderUpdate,
  WorkOrderLineItemListRead,
} from "./model/types";
