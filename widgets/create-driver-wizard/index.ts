/**
 * Add-driver wizard — the multi-step create flow behind Fleet > Drivers >
 * "Add driver" (Figma 1246:81985).
 *
 * A widget, not a feature: the steps compose `features/drivers` (the driver
 * itself), `features/hr-driver-contracts` (the contract) and
 * `features/accounting/recurring-charges` (the driver's charges), and a feature
 * may not import a sibling feature.
 */
export { CreateDriverWizard } from "./ui/create-driver-wizard";
// Reused whole by `widgets/driver-hire`, which puts this same step in a
// modal for a driver who already exists but has no contract.
export {
  ContractStep,
  CONTRACT_FORM_ID,
  contractStepDefaults,
  type ContractStepValues,
  type ContractStepProps,
} from "./ui/contract-step";
export {
  contractStepAssignment,
  type ContractStepAssignmentValues,
  type DriverAssignmentPatch,
} from "./model/contract-assignment";
export {
  DRIVER_WIZARD_STEPS,
  isDriverWizardStep,
  driverWizardStepIndex,
  type DriverWizardStep,
} from "./model/wizard-steps";
