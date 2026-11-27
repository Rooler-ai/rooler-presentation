/**
 * Thin wrappers over the generated `hr-offboarding` client — one adapter file
 * to fix if the backend relocates the tag on a regen.
 *
 * Offboarding starts from a driver, not from the process, and can be cancelled
 * only while the driver still works (the contract hasn't ended).
 */
import {
  hrOffboardingApproveOffboardingTaskDocumentRoute,
  hrOffboardingCancelOffboardingProcessRoute,
  hrOffboardingBlockOffboardingTaskRoute,
  hrOffboardingCompleteOffboardingProcessRoute,
  hrOffboardingCompleteOffboardingTaskRoute,
  hrOffboardingGetOffboardingProcessRoute,
  hrOffboardingListOffboardingProcessesRoute,
  hrOffboardingMoveOffboardingStageRoute,
  hrOffboardingOffboardingDashboard,
  hrOffboardingOffboardingPipeline,
  hrOffboardingOffboardingProcessesQueryConfig,
  hrOffboardingScheduleOffboardingTaskRoute,
  hrOffboardingSkipOffboardingTaskRoute,
  hrOffboardingStartDriverOffboarding,
  hrOffboardingUncompleteOffboardingTaskRoute,
  hrOffboardingUpdateOffboardingProcessRoute,
  hrOffboardingUploadOffboardingTaskDocumentRoute,
} from "@/shared/api/generated/hr-offboarding/hr-offboarding";
import { hrDriversDriverLastSeparation } from "@/shared/api/generated/hr-drivers/hr-drivers";

import type {
  BodyHrOffboardingUploadOffboardingTaskDocumentRoute,
  CompleteOffboarding,
  HrOffboardingListOffboardingProcessesRouteParams,
  OffboardingCancel,
  OffboardingDocumentApprove,
  OffboardingMoveStage,
  OffboardingProcessUpdate,
  OffboardingTaskBlock,
  OffboardingTaskComplete,
  ScheduleTask,
  StartOffboarding,
} from "../model/types";

export const hrOffboardingApi = {
  // Reads
  list: (params: HrOffboardingListOffboardingProcessesRouteParams) =>
    hrOffboardingListOffboardingProcessesRoute(params),
  queryConfig: () => hrOffboardingOffboardingProcessesQueryConfig(),
  get: (uuid: string) => hrOffboardingGetOffboardingProcessRoute(uuid),
  dashboard: () => hrOffboardingOffboardingDashboard(),
  pipeline: () => hrOffboardingOffboardingPipeline(),

  // Process lifecycle. `start` is driver-scoped and terminates the driver's
  // active contract as part of the call — always confirm before firing it.
  start: (driverUuid: string, data: StartOffboarding) =>
    hrOffboardingStartDriverOffboarding(driverUuid, data),
  moveStage: (uuid: string, data: OffboardingMoveStage) =>
    hrOffboardingMoveOffboardingStageRoute(uuid, data),
  complete: (uuid: string, data?: CompleteOffboarding) =>
    hrOffboardingCompleteOffboardingProcessRoute(uuid, data),
  update: (uuid: string, data: OffboardingProcessUpdate) =>
    hrOffboardingUpdateOffboardingProcessRoute(uuid, data),
  cancel: (uuid: string, data: OffboardingCancel) =>
    hrOffboardingCancelOffboardingProcessRoute(uuid, data),

  // The re-hire flow's read of the driver's latest completed separation.
  lastSeparation: (driverUuid: string) => hrDriversDriverLastSeparation(driverUuid),
  // A task's yard visit, to keep the yard when rescheduling.

  // Task lifecycle
  completeTask: (taskUuid: string, data: OffboardingTaskComplete) =>
    hrOffboardingCompleteOffboardingTaskRoute(taskUuid, data),
  uncompleteTask: (taskUuid: string) => hrOffboardingUncompleteOffboardingTaskRoute(taskUuid),
  blockTask: (taskUuid: string, data: OffboardingTaskBlock) =>
    hrOffboardingBlockOffboardingTaskRoute(taskUuid, data),
  skipTask: (taskUuid: string) => hrOffboardingSkipOffboardingTaskRoute(taskUuid),
  scheduleTask: (taskUuid: string, data: ScheduleTask) =>
    hrOffboardingScheduleOffboardingTaskRoute(taskUuid, data),

  // Documents
  uploadTaskDocument: (
    taskUuid: string,
    data: BodyHrOffboardingUploadOffboardingTaskDocumentRoute,
  ) => hrOffboardingUploadOffboardingTaskDocumentRoute(taskUuid, data),
  approveTaskDocument: (taskUuid: string, data: OffboardingDocumentApprove) =>
    hrOffboardingApproveOffboardingTaskDocumentRoute(taskUuid, data),
};
