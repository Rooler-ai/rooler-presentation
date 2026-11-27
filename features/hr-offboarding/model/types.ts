/**
 * HR Offboarding (Processes) — type seam over the generated client.
 *
 * The backend keeps offboarding's enums and schemas separate from onboarding's
 * even where the values match, so nothing here is shared with
 * `features/hr-onboarding` — it only looks alike.
 */
export type {
  BodyHrOffboardingUploadOffboardingTaskDocumentRoute,
  CompleteOffboarding,
  DriverRefShort,
  FinalMoney,
  HrOffboardingListOffboardingProcessesRouteParams,
  LastSeparationRead,
  OffboardingCancel,
  OffboardingDashboardRead,
  OffboardingDashboardReadStatusCounts,
  OffboardingDocumentApprove,
  OffboardingMoveStage,
  OffboardingPipelineColumn,
  OffboardingPipelineRead,
  OffboardingProcessListRead,
  OffboardingProcessRead,
  OffboardingProcessUpdate,
  OffboardingReasonRead,
  OffboardingReasonRef,
  OffboardingStageInstanceRead,
  OffboardingTaskBlock,
  OffboardingTaskComplete,
  OffboardingTaskInstanceRead,
  PageOffboardingProcessListRead,
  ScheduleTask,
  StartOffboarding,
} from "@/shared/api/generated/models";

export {
  OffboardingStatus,
  OffboardingTaskOwner,
  OffboardingTaskStatus,
} from "@/shared/api/generated/models";
