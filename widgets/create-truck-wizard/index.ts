/**
 * Add-truck wizard — the multi-step create flow behind Fleet > Trucks >
 * "Add truck" (Figma 1686:121777).
 *
 * A widget, not a feature: the steps compose `features/trucks` (the truck
 * itself) with `features/files` / `features/compliance` (its documents, via
 * `widgets/entity-documents-step`), and a feature may not import a sibling.
 */
export { CreateTruckWizard } from "./ui/create-truck-wizard";
// Reused by the trailer and driver wizards: one rule for where a create lands
// and when the selection widens (a `shared/tenancy` home is the eventual one).
export {
  useCreateCompanyTarget,
  type CreateCompanyTarget,
  type CreateCompanyTargetTools,
  type WidenedSelection,
} from "./model/use-create-company-target";
export {
  TRUCK_WIZARD_STEPS,
  isTruckWizardStep,
  truckWizardStepIndex,
  type TruckWizardStep,
} from "./model/wizard-steps";
