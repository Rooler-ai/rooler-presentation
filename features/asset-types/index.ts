/**
 * Asset types feature — public API.
 * Company-configurable lookup for Inventory Assets (GPS tracker, reefer unit,
 * tires…), each scoped to trucks, trailers, or both.
 */
export { AssetTypesTable } from "./ui";
export {
  useAssetTypesQuery,
  useCreateAssetTypeMutation,
  useDeleteAssetTypeMutation,
  useUpdateAssetTypeMutation,
} from "./hooks";
export { ASSET_VEHICLE_KIND_LABELS } from "./model/labels";
