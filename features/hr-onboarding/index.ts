/**
 * HR Onboarding (Processes) — runtime side of the templates pair: each new
 * hire walks through a process built from a template, with per-task actions
 * (complete / block / skip / upload / approve).
 */
export { OnboardingProcessesTable } from "./ui/processes-table";
export { OnboardingProcessDetail } from "./ui/onboarding-process-detail";
export { OnboardingDashboardStrip } from "./ui/dashboard-strip";
export { ProcessStatusBadge } from "./ui/process-status-badge";

export {
  ONBOARDING_STATUS_INFO,
  ONBOARDING_STATUS_OPTIONS,
  TASK_STATUS_INFO,
} from "./model/status-config";

export type {
  OnboardingProcessListRead,
  OnboardingProcessRead,
  OnboardingStageInstanceRead,
  OnboardingTaskInstanceRead,
} from "./model/types";
