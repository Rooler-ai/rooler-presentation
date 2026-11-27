/**
 * The Add-driver wizard's four steps (Figma 1246:81985).
 *
 * Only `personal` is designed and built; the rest render a "soon" placeholder
 * so the flow's shape — and the driver uuid it carries between steps — is in
 * place for when those screens land.
 */
export const DRIVER_WIZARD_STEPS = [
  { key: "personal", label: "Personal details" },
  { key: "contract", label: "Contract" },
  { key: "documents", label: "Documents" },
  { key: "fuel-card", label: "Fuel card" },
] as const;

export type DriverWizardStep = (typeof DRIVER_WIZARD_STEPS)[number]["key"];

export const isDriverWizardStep = (value: string | null): value is DriverWizardStep =>
  DRIVER_WIZARD_STEPS.some((step) => step.key === value);

export const driverWizardStepIndex = (step: DriverWizardStep): number =>
  DRIVER_WIZARD_STEPS.findIndex((s) => s.key === step);
