// Vendor read hooks live at `@/entities/vendor`; mutations + detail-view
// orchestrator stay here.
export {
  useInfiniteVendorsQuery,
  useVendorsQuery,
  type VendorsQueryParams,
  useVendorDetailQuery,
} from "@/entities/vendor";

export {
  useCreateVendorMutation,
  useUpdateVendorMutation,
  useDeleteVendorMutation,
} from "./use-vendor-mutations";
