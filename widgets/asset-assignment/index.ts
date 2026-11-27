/**
 * Company assignment of trucks, trailers and drivers (ADR 0007): Assign (pool
 * → company), Unassign (company → pool) and Transfer (company → company)
 * dialogs, the ⋮-menu items and a list row's inline Assign that open them,
 * and the "moved" state a detail page shows when its asset left the selected
 * companies ("Show in <company>").
 *
 * A widget because it composes the three asset features with the HR
 * offboarding reasons. Import from `@/widgets/asset-assignment` only.
 */
export {
  ASSET_NOUN,
  ASSIGN_PERMISSION,
  type AssetKind,
  type AssetRef,
  type AssignmentAction,
} from "./model/asset-kind";
export { selectionWithCompany } from "./model/assignment-forms";
export {
  useAssetAssignmentDialogs,
  type AssetAssignmentDialogs,
} from "./ui/use-asset-assignment-dialogs";
export { AssignmentMenuItems, type AssignmentMenuItemsProps } from "./ui/assignment-menu-items";
export { PoolAssignButton } from "./ui/pool-assign-button";
export { AssetMovedState, type AssetMovedStateProps } from "./ui/asset-moved-state";
export {
  AssignToCompanyDialog,
  type AssignToCompanyDialogProps,
} from "./ui/assign-to-company-dialog";
export { UnassignToPoolDialog, type UnassignToPoolDialogProps } from "./ui/unassign-to-pool-dialog";
export { TransferDialog, type TransferDialogProps } from "./ui/transfer-dialog";
