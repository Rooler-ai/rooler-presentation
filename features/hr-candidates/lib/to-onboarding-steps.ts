import type { StepKey, StepRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";

import type {
  CandidateOnboardingStep,
  OnboardingStepStatus,
} from "../model/candidate-onboarding-step";
import { COMPLETE_STEP_STATUSES } from "../model/onboarding-step-status-config";

const asStatus = (status: string): OnboardingStepStatus => status as OnboardingStepStatus;

const OWNER_WAITING: Record<string, string> = {
  driver: "Waiting on the driver",
  vendor: "Waiting on the vendor",
  platform: "Waiting on Rooler",
};

/** "2 of 4 checks done" — a parent step's line from its required children. */
const childrenLine = (children: StepRead[]) => {
  const required = children.filter((child) => child.required);
  const done = required.filter((child) => COMPLETE_STEP_STATUSES.has(asStatus(child.status)));
  return `${done.length} of ${required.length} ${required.length === 1 ? "check" : "checks"} done`;
};

/** What a held step resumes as — its status from before the hold (`previous_status`). */
const RESUMES_AS: Record<string, string> = {
  waiting: "Pending",
  in_progress: "In progress",
  needs_review: "Needs review",
  blocked: "Blocked",
  not_started: "Not started",
};

/**
 * "On hold · the case moved back a stage" (+ "· resumes as In progress"): a
 * later stage's step paused by a backward move; Resume puts it back.
 */
export const onHoldLine = (previousStatus: string | null | undefined): string => {
  const resumes = previousStatus ? RESUMES_AS[previousStatus] : undefined;
  return `On hold · the case moved back a stage${resumes ? ` · resumes as ${resumes}` : ""}`;
};

/**
 * The row's second line, from what the step carries — the backend has no
 * subtitle: a person's decision with its reason, the completion date, the
 * children's progress for a parent (Screening), or who the step waits on.
 */
const subtitle = (step: StepRead): string => {
  const on = (date?: string | null) => (date ? ` · ${formatDate(date)}` : "");
  switch (step.status) {
    case "overridden":
      return `Overridden${on(step.overridden_at)}${step.override_reason ? ` · ${step.override_reason}` : ""}`;
    case "waived":
      return `Waived${step.waiver_basis ? ` · ${step.waiver_basis}` : ""}`;
    case "skipped":
      return `Skipped${step.skip_reason ? ` · ${step.skip_reason}` : ""}`;
    case "not_needed":
      return "Closed at hire, not needed";
    case "on_hold":
      return onHoldLine(step.previous_status);
    case "done":
      return `Completed${step.completed_manually ? " by hand" : ""}${on(step.completed_at)}`;
  }
  const required = step.children?.filter((child) => child.required) ?? [];
  if (required.length > 0) return childrenLine(step.children ?? []);
  const waitingOn = OWNER_WAITING[step.owner];
  if (waitingOn) return waitingOn;
  if (step.started_at) return `Started${on(step.started_at)}`;
  return step.required ? "Required" : "Optional";
};

/**
 * The hiring case's top-level steps as the Pipeline tab's rows, in pipeline
 * order. What a row opens onto is the step body registered for its key
 * (`ui/detail/sections/onboarding-steps/bodies/`).
 */
export function toOnboardingSteps(steps: StepRead[]): CandidateOnboardingStep[] {
  return [...steps]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((step, index) => ({
      uuid: step.uuid,
      step_key: step.step_key as StepKey,
      step,
      sequence: index + 1,
      title: step.label,
      subtitle: subtitle(step),
      status: asStatus(step.status),
    }));
}
