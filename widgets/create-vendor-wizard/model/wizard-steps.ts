/**
 * The Add-vendor wizard's two steps — details (with the conditional login
 * section for owner-operators) and documents. Shorter than the driver
 * wizard's four: a vendor has no contract or fuel-card equivalent.
 */
export const VENDOR_WIZARD_STEPS = [
  { key: "details", label: "Details" },
  { key: "documents", label: "Documents" },
] as const;

export type VendorWizardStep = (typeof VENDOR_WIZARD_STEPS)[number]["key"];

export const isVendorWizardStep = (value: string | null): value is VendorWizardStep =>
  VENDOR_WIZARD_STEPS.some((step) => step.key === value);

export const vendorWizardStepIndex = (step: VendorWizardStep): number =>
  VENDOR_WIZARD_STEPS.findIndex((s) => s.key === step);
