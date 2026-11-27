/**
 * Feature-local type seam for Work Orders.
 *
 * UI/hooks import work-order types from here (not from `generated/`), so a
 * future backend reshape is absorbed by re-aliasing in this one file instead of
 * rippling across the feature. Enum values + the verbose generated names are
 * normalized to readable aliases.
 */
export type {
  WorkOrderRead,
  WorkOrderDetail,
  RepairedViolationRef,
  WorkOrderCreate,
  WorkOrderUpdate,
  // The spec split this schema in two when the auto-draft endpoint began RETURNING
  // line items: `…Input` is what a create / update request carries, `…Output` is
  // the draft the backend sends back. This feature only builds requests.
  WorkOrderLineItemCreateInput as WorkOrderLineItemCreate,
  WorkOrderLineItemListRead,
  WorkOrderLineItemPage,
  WorkOrderLineItemTotals,
  WorkOrdersListLineItemsParams,
  PageWorkOrderRead,
  WorkOrdersListWorkOrdersParams,
  ProcedureSummary,
  CompanySummary,
  AppDbModelsFleetWorkOrderEnumsPaymentType as WorkOrderPaymentType,
  AppFleetWorkOrderSchemasWorkOrderDriverSummary as WorkOrderDriverSummary,
  AppFleetWorkOrderSchemasWorkOrderTruckSummary as WorkOrderTruckSummary,
  AppFleetWorkOrderSchemasWorkOrderTrailerSummary as WorkOrderTrailerSummary,
  AppFleetWorkOrderSchemasWorkOrderUserSummary as WorkOrderUserSummary,
  AppFleetWorkOrderSchemasWorkOrderVendorSummary as WorkOrderVendorSummary,
  AppFleetWorkOrderSchemasWorkOrderBillSummary as WorkOrderBillSummary,
  // The Payments tab (BAC-522): payments to the shop, the bills the work order
  // is on, and a row of the bill picker (`GET /accounting/bills`).
  WorkOrderPaymentRead,
  WorkOrderPaymentCreate,
  WorkOrderPaymentUpdate,
  WorkOrderBillRead,
  BillListRow as WorkOrderBillOption,
} from "@/shared/api/generated/models";

export {
  WorkOrderStatus,
  WorkOrderType,
  LineItemKind,
  WorkOrderPriority,
  WorkOrderPaymentStatus,
  WorkOrderBillReadLink,
  BillStatus,
} from "@/shared/api/generated/models";
export { AppDbModelsFleetWorkOrderEnumsPaymentType as WorkOrderPaymentTypeEnum } from "@/shared/api/generated/models";
