/**
 * The Add-truck wizard's two steps (Figma 1686:121777).
 *
 * Truck details creates the record; Documents then fills the system folders the
 * backend provisions with it.
 */
export const TRUCK_WIZARD_STEPS = [
  { key: "details", label: "Truck details" },
  { key: "documents", label: "Documents" },
] as const;

export type TruckWizardStep = (typeof TRUCK_WIZARD_STEPS)[number]["key"];

export const isTruckWizardStep = (value: string | null): value is TruckWizardStep =>
  TRUCK_WIZARD_STEPS.some((step) => step.key === value);

export const truckWizardStepIndex = (step: TruckWizardStep): number =>
  TRUCK_WIZARD_STEPS.findIndex((s) => s.key === step);
