/**
 * Driver offboarding entry point — the ⋮ menu action on the driver detail page
 * that terminates the driver's contract and opens their exit checklist.
 *
 * Two pieces on purpose: the menu item lives inside the dropdown (which
 * unmounts on close), the dialog host outside it.
 */
export {
  OffboardDriverMenuItem,
  type OffboardDriverMenuItemProps,
} from "./ui/offboard-driver-menu-item";
export {
  OffboardDriverDialogHost,
  type OffboardDriverDialogHostProps,
} from "./ui/offboard-driver-dialog-host";
