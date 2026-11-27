/**
 * The Add-trailer wizard's two steps (Figma 2033:163358).
 *
 * Trailer details creates the record; Documents then fills the system folders
 * the backend provisions with it.
 *
 * Figma labels the first segment "Truck details" — a copy-paste from the
 * Add-truck frame it was cloned from; the step is about the trailer.
 */
export const TRAILER_WIZARD_STEPS = [
  { key: "details", label: "Trailer details" },
  { key: "documents", label: "Documents" },
] as const;

export type TrailerWizardStep = (typeof TRAILER_WIZARD_STEPS)[number]["key"];

export const isTrailerWizardStep = (value: string | null): value is TrailerWizardStep =>
  TRAILER_WIZARD_STEPS.some((step) => step.key === value);

export const trailerWizardStepIndex = (step: TrailerWizardStep): number =>
  TRAILER_WIZARD_STEPS.findIndex((s) => s.key === step);
