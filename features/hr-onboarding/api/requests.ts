/**
 * Thin wrappers over the generated `hr-onboarding` client — one adapter file
 * to fix if the backend relocates the tag on a regen.
 */
import {
  hrOnboardingApproveOnboardingTaskDocument,
  hrOnboardingBlockOnboardingTask,
  hrOnboardingCancelOnboardingProcess,
  hrOnboardingCompleteOnboardingProcess,
  hrOnboardingCompleteOnboardingTask,
  hrOnboardingGetOnboardingProcess,
  hrOnboardingListOnboardingProcesses,
  hrOnboardingMoveOnboardingStage,
  hrOnboardingMyOnboarding,
  hrOnboardingOnboardingDashboard,
  hrOnboardingOnboardingPipeline,
  hrOnboardingOnboardingProcessesQueryConfig,
  hrOnboardingSkipOnboardingTask,
  hrOnboardingStartOnboardingProcess,
  hrOnboardingUncompleteOnboardingTask,
  hrOnboardingUploadOnboardingTaskDocument,
} from "@/shared/api/generated/hr-onboarding/hr-onboarding";

import type {
  BodyHrOnboardingUploadOnboardingTaskDocument,
  DocumentApprove,
  HrOnboardingListOnboardingProcessesParams,
  MoveStage,
  OnboardingCancel,
  TaskBlock,
  TaskComplete,
} from "../model/types";

export const hrOnboardingApi = {
  // Reads
  list: (params: HrOnboardingListOnboardingProcessesParams) =>
    hrOnboardingListOnboardingProcesses(params),
  queryConfig: () => hrOnboardingOnboardingProcessesQueryConfig(),
  get: (uuid: string) => hrOnboardingGetOnboardingProcess(uuid),
  dashboard: () => hrOnboardingOnboardingDashboard(),
  pipeline: () => hrOnboardingOnboardingPipeline(),
  myOnboarding: () => hrOnboardingMyOnboarding(),

  // Process lifecycle
  start: (uuid: string) => hrOnboardingStartOnboardingProcess(uuid),
  moveStage: (uuid: string, data: MoveStage) => hrOnboardingMoveOnboardingStage(uuid, data),
  complete: (uuid: string) => hrOnboardingCompleteOnboardingProcess(uuid),
  cancel: (uuid: string, data: OnboardingCancel) => hrOnboardingCancelOnboardingProcess(uuid, data),

  // Task lifecycle
  completeTask: (taskUuid: string, data: TaskComplete) =>
    hrOnboardingCompleteOnboardingTask(taskUuid, data),
  uncompleteTask: (taskUuid: string) => hrOnboardingUncompleteOnboardingTask(taskUuid),
  blockTask: (taskUuid: string, data: TaskBlock) => hrOnboardingBlockOnboardingTask(taskUuid, data),
  skipTask: (taskUuid: string) => hrOnboardingSkipOnboardingTask(taskUuid),

  // Documents + sign contract
  uploadTaskDocument: (taskUuid: string, data: BodyHrOnboardingUploadOnboardingTaskDocument) =>
    hrOnboardingUploadOnboardingTaskDocument(taskUuid, data),
  approveTaskDocument: (taskUuid: string, data: DocumentApprove) =>
    hrOnboardingApproveOnboardingTaskDocument(taskUuid, data),
};
