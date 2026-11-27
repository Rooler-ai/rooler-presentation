/**
 * Hire — the ⋮ menu action on the driver detail page that gives a driver
 * without an active contract one, using the Add-driver wizard's Contract step
 * in a modal.
 *
 * A widget, not part of `features/drivers`: it composes that feature with
 * `features/hr-driver-contracts` and with `widgets/create-driver-wizard` (whose
 * step it reuses). The inverse of `widgets/driver-termination` — exactly one of
 * the two is ever visible in the menu. Rehire — the same dialog in `rehire`
 * mode — is the pool driver's counterpart, for an ex-employee.
 */
export { HireDriverMenuItem, type HireDriverMenuItemProps } from "./ui/hire-driver-menu-item";
export { RehireDriverMenuItem, type RehireDriverMenuItemProps } from "./ui/rehire-driver-menu-item";
export { HireDriverDialog, type HireDriverDialogProps } from "./ui/hire-driver-dialog";
