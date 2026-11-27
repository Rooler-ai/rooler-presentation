/**
 * Thin wrappers over the generated `hr-offboarding-templates` client — one
 * adapter file to fix if the backend relocates the tag on a regen.
 *
 * The exit-reason catalog lives under the same backend tag, so it's adapted
 * here too even though it's a separate surface.
 */
import {
  hrOffboardingTemplatesAddOffboardingTemplateStage,
  hrOffboardingTemplatesAddOffboardingTemplateTask,
  hrOffboardingTemplatesCreateOffboardingReasonRoute,
  hrOffboardingTemplatesCreateOffboardingTemplateRoute,
  hrOffboardingTemplatesDeleteOffboardingReasonRoute,
  hrOffboardingTemplatesDeleteOffboardingTemplateRoute,
  hrOffboardingTemplatesDeleteOffboardingTemplateStage,
  hrOffboardingTemplatesDeleteOffboardingTemplateTask,
  hrOffboardingTemplatesGetOffboardingTemplateRoute,
  hrOffboardingTemplatesListOffboardingReasonsRoute,
  hrOffboardingTemplatesListOffboardingTemplatesRoute,
  hrOffboardingTemplatesUpdateOffboardingReasonRoute,
  hrOffboardingTemplatesUpdateOffboardingTemplateRoute,
  hrOffboardingTemplatesUpdateOffboardingTemplateStage,
  hrOffboardingTemplatesUpdateOffboardingTemplateTask,
} from "@/shared/api/generated/hr-offboarding-templates/hr-offboarding-templates";

import type {
  HrOffboardingTemplatesListOffboardingTemplatesRouteParams,
  OffboardingReasonCreate,
  OffboardingReasonUpdate,
  OffboardingTemplateCreate,
  OffboardingTemplateStageCreate,
  OffboardingTemplateStageUpdate,
  OffboardingTemplateTaskCreate,
  OffboardingTemplateTaskUpdate,
  OffboardingTemplateUpdate,
} from "../model/types";

export const hrOffboardingTemplatesApi = {
  list: (params?: HrOffboardingTemplatesListOffboardingTemplatesRouteParams) =>
    hrOffboardingTemplatesListOffboardingTemplatesRoute(params),
  get: (uuid: string) => hrOffboardingTemplatesGetOffboardingTemplateRoute(uuid),
  create: (data: OffboardingTemplateCreate) =>
    hrOffboardingTemplatesCreateOffboardingTemplateRoute(data),
  update: (uuid: string, data: OffboardingTemplateUpdate) =>
    hrOffboardingTemplatesUpdateOffboardingTemplateRoute(uuid, data),
  /** 409 unless `force` — an in-flight exit is still using the template. */
  remove: (uuid: string, force = false) =>
    hrOffboardingTemplatesDeleteOffboardingTemplateRoute(uuid, force ? { force: true } : undefined),

  addStage: (templateUuid: string, data: OffboardingTemplateStageCreate) =>
    hrOffboardingTemplatesAddOffboardingTemplateStage(templateUuid, data),
  updateStage: (stageUuid: string, data: OffboardingTemplateStageUpdate) =>
    hrOffboardingTemplatesUpdateOffboardingTemplateStage(stageUuid, data),
  removeStage: (stageUuid: string) =>
    hrOffboardingTemplatesDeleteOffboardingTemplateStage(stageUuid),

  addTask: (stageUuid: string, data: OffboardingTemplateTaskCreate) =>
    hrOffboardingTemplatesAddOffboardingTemplateTask(stageUuid, data),
  updateTask: (taskUuid: string, data: OffboardingTemplateTaskUpdate) =>
    hrOffboardingTemplatesUpdateOffboardingTemplateTask(taskUuid, data),
  removeTask: (taskUuid: string) => hrOffboardingTemplatesDeleteOffboardingTemplateTask(taskUuid),

  // Exit-reason catalog. GET lazily seeds a starter set for companies that
  // have none, so an empty first response is not expected.
  listReasons: () => hrOffboardingTemplatesListOffboardingReasonsRoute(),
  createReason: (data: OffboardingReasonCreate) =>
    hrOffboardingTemplatesCreateOffboardingReasonRoute(data),
  updateReason: (reasonUuid: string, data: OffboardingReasonUpdate) =>
    hrOffboardingTemplatesUpdateOffboardingReasonRoute(reasonUuid, data),
  removeReason: (reasonUuid: string) =>
    hrOffboardingTemplatesDeleteOffboardingReasonRoute(reasonUuid),
};
