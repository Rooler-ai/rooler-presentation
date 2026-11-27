/**
 * Vendor entity — read primitives shared across features. Vendor CRUD UI and
 * mutation hooks live in `features/vendors`.
 */
export { VendorSelector, type VendorSelectorProps } from "./ui/vendor-selector";

export {
  useInfiniteVendorsQuery,
  useVendorsQuery,
  useVendorDirectory,
  type VendorsQueryParams,
  useVendorDetailQuery,
} from "./hooks";

export { vendorsApi, vendorKeys, type VendorsListParams } from "./api";

export {
  mapApiVendorToRow,
  type VendorRow,
  VENDOR_TYPE_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  formatVendorType,
  formatPaymentMethod,
} from "./model";
export { formatVendorAddress, formatPaymentTerms } from "./lib";

// Feature-neutral type aliases so consumers never import the generated names.
export type {
  VendorRead as Vendor,
  AppEntitiesSchemasVendorVendorSummary as VendorSummary,
  VendorCreate as VendorCreateInput,
  VendorUpdate as VendorUpdateInput,
} from "@/shared/api/generated/models";
