/**
 * HR Offboarding (Processes) — runtime side of the templates pair: a driver
 * exit runs through a process built from a template, with per-task actions
 * (complete / block / skip / upload / approve / schedule).
 *
 * Starting a process lives on the driver, not here: it ends the driver's
 * contract, so it belongs next to the driver record.
 */
export { OffboardingProcessesTable } from "./ui/processes-table";
export { OffboardingProcessDetail } from "./ui/offboarding-process-detail";
export { OffboardingDashboardStrip } from "./ui/dashboard-strip";
export { ProcessStatusBadge } from "./ui/process-status-badge";

export { SeparationDetailsFields } from "./ui/separation-details-fields";

export { useStartOffboardingMutation } from "./hooks/use-process-mutations";
export { useDriverLastSeparationQuery } from "./hooks/use-driver-last-separation-query";

export {
  emptySeparationDetails,
  filledDetails,
  rehireEligibilityLabel,
  separationKindLabel,
  startOffboardingSchema,
  type SeparationDetailValues,
} from "./model/separation";

export {
  OFFBOARDING_STATUS_INFO,
  OFFBOARDING_STATUS_OPTIONS,
  TASK_STATUS_INFO,
} from "./model/status-config";

export type {
  OffboardingProcessListRead,
  OffboardingProcessRead,
  OffboardingStageInstanceRead,
  OffboardingTaskInstanceRead,
} from "./model/types";
