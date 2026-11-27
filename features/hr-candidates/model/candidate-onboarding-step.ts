/**
 * The Pipeline tab's "Onboarding steps" rows (Figma 5388:96837). A row is built
 * from the hiring case's `StepRead` (`lib/to-onboarding-steps.ts`); what it opens
 * onto is the step body registered for its key
 * (`ui/detail/sections/onboarding-steps/bodies/`), each reading its own resource.
 */

import type { StepKey, StepRead } from "@/shared/api/generated/models";

/** A hiring step's status (`StepRead.status`, docs/guides/hr/02 "Step status"). */
export type OnboardingStepStatus =
  | "not_started"
  | "waiting"
  | "in_progress"
  | "needs_review"
  | "blocked"
  | "done"
  | "skipped"
  | "waived"
  | "failed"
  | "overridden"
  | "not_needed"
  /** A later-stage step paused when the case moved back a stage. */
  | "on_hold";

export interface CandidateOnboardingStep {
  uuid: string;
  /** `consents`, `application`, `cdl_verification`, `screening`, … */
  step_key: StepKey;
  /** The backend's step as read — what a step body works from. */
  step: StepRead;
  /** The number in the row's glyph (a check once done). */
  sequence: number;
  title: string;
  subtitle: string;
  status: OnboardingStepStatus;
}
