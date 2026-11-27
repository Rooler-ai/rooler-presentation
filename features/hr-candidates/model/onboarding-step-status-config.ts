import type { OnboardingStepStatus } from "./candidate-onboarding-step";

/**
 * Label and colour of an onboarding step's status pill (Figma 5388:96837 draws
 * Done / Pending / Needs review / In progress). The backend's `waiting` is the
 * frame's "Pending" (the spec's "Sent"); the person's decisions — skipped,
 * waived, overridden, not needed — read as what they are, the frame has no pill
 * for them.
 */
export const ONBOARDING_STEP_STATUS_CONFIG: Record<
  OnboardingStepStatus,
  { label: string; className: string }
> = {
  not_started: { label: "Not started", className: "text-label-tertiary" },
  waiting: { label: "Pending", className: "text-accent-orange" },
  in_progress: { label: "In progress", className: "text-primary" },
  needs_review: { label: "Needs review", className: "text-accent-orange" },
  blocked: { label: "Blocked", className: "text-accent-red" },
  done: { label: "Done", className: "text-accent-green" },
  skipped: { label: "Skipped", className: "text-label-tertiary" },
  waived: { label: "Waived", className: "text-accent-green" },
  failed: { label: "Failed", className: "text-accent-red" },
  overridden: { label: "Overridden", className: "text-accent-green" },
  not_needed: { label: "Not needed", className: "text-label-tertiary" },
  on_hold: { label: "On hold", className: "text-label-secondary" },
};

/**
 * The pill for a status as the server sent it (`StepRead.status` is a plain
 * string): a value this client doesn't know yet reads humanized and muted
 * instead of throwing.
 */
export const onboardingStepStatusConfig = (status: string): { label: string; className: string } =>
  ONBOARDING_STEP_STATUS_CONFIG[status as OnboardingStepStatus] ?? {
    label: status ? status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, " ") : "—",
    className: "text-label-tertiary",
  };

/** Statuses that complete a step for the hire gate — the row shows a check. */
export const COMPLETE_STEP_STATUSES: ReadonlySet<OnboardingStepStatus> = new Set([
  "done",
  "skipped",
  "waived",
  "overridden",
  "not_needed",
]);
