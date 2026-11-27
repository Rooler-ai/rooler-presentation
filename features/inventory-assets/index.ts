/**
 * Inventory assets feature — public API.
 * The organization's installable equipment (ELDs, cameras, cables, tires…):
 * each piece sits in stock at a warehouse (a company site), goes out to a
 * truck or trailer (the driver on it responsible), and comes back — every
 * stint a dated history row. The Fleet › Inventory pages (the per-type
 * landing, the type page, the asset page), the driver page's Inventory tab
 * and the truck page's read it. An asset's files sit in the file manager under
 * `ASSET_FILES_OWNER_TYPE`; the asset page's route injects their tiles.
 * Drivers' lost / damaged reports are the landing's Reports tab
 * (`InventoryReportsTable`, the open count `useOpenInventoryAssetReportsCount`).
 */
export {
  DriverInventoryTab,
  InventoryAssetPageView,
  InventoryAssetsTable,
  InventoryAssetFormDialog,
  InventoryReportsTable,
  InventoryTypesTable,
  InventoryTypePageView,
  useInventoryActionDialogs,
  useInventoryRowDialogs,
} from "./ui";
export {
  useAssignInventoryAssetMutation,
  useChangeInventoryDriverMutation,
  useCreateInventoryAssetMutation,
  useDeleteInventoryAssetMutation,
  useInfiniteInventoryAssetsQuery,
  useInventoryAssetHistoryQuery,
  useInventoryAssetQuery,
  useInventoryTypeSummaryQuery,
  useMoveInventoryAssetMutation,
  useOpenInventoryAssetReportsCount,
  useReturnInventoryAssetMutation,
  useSendInventoryAssetForSignatureMutation,
  useSetInventoryAssetStatusMutation,
  useUpdateInventoryAssetMutation,
  type InventoryTypeSummaryResult,
} from "./hooks";
export { inventoryAssetKeys } from "./api/query-keys";
export {
  INVENTORY_ASSET_STATUSES,
  INVENTORY_TABS,
  inventoryAssetActions,
  inventoryAssetStatusPresentation,
  isInventoryAssetStatus,
  SETTABLE_STATUSES,
  UNASSIGNED_STATUSES,
  type InventoryAssetAction,
  type InventoryAssetStatus,
  type InventoryTabValue,
} from "./model/status";
export { summaryForType, unassignedCount, type InventoryTypeSummary } from "./model/summary";
export { ASSET_FILES_OWNER_TYPE, ASSET_FOLDER_ORDER } from "./model/asset-files";
