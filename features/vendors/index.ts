/**
 * Vendors feature — CRUD UI and mutation hooks for vendor management.
 *
 * Vendor READ primitives (selector, list/detail queries, api wrapper, model
 * types, formatters) live at `@/entities/vendor`. This barrel keeps the
 * feature's public API + re-exports the entity reads for back-compat.
 */

// Feature-owned CRUD UI
export { VendorsTable, type VendorsTableProps } from "./ui/vendors-table";
export {
  VendorDetailPageView,
  type VendorDetailPageViewProps,
  VENDOR_DETAIL_TABS,
  VENDOR_DETAIL_TAB_PARAM,
  isVendorDetailTabValue,
  type VendorDetailTabValue,
} from "./ui/detail-page";

// Feature-owned mutations
export { useCreateVendorMutation, useUpdateVendorMutation, useDeleteVendorMutation } from "./hooks";

// Re-export of the entity layer for back-compat with existing import paths.
export {
  VendorSelector,
  type VendorSelectorProps,
  useInfiniteVendorsQuery,
  useVendorsQuery,
  type VendorsQueryParams,
  useVendorDetailQuery,
  vendorsApi,
  vendorKeys,
  type VendorsListParams,
  mapApiVendorToRow,
  type VendorRow,
  VENDOR_TYPE_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  formatVendorType,
  formatPaymentMethod,
  formatVendorAddress,
  formatPaymentTerms,
  type Vendor,
  type VendorSummary,
  type VendorCreateInput,
  type VendorUpdateInput,
} from "@/entities/vendor";
