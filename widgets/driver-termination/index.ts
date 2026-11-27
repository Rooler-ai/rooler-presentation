/**
 * Driver termination — the ⋮ menu action on the driver detail page that ends
 * the driver's active contract and nothing else.
 *
 * A widget, not part of `features/drivers`, because it wires that feature to
 * `features/hr-driver-contracts` (whose PATCH does the work) and features may
 * not import each other. Same shape as `widgets/driver-offboarding`, its
 * heavier sibling: menu item inside the dropdown, dialog outside it.
 */
export {
  TerminateDriverMenuItem,
  type TerminateDriverMenuItemProps,
} from "./ui/terminate-driver-menu-item";
export {
  TerminateDriverDialog,
  type TerminateDriverDialogProps,
} from "./ui/terminate-driver-dialog";
