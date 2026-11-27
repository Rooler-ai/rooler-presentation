/**
 * Thin wrappers over the generated `hr-onboarding-templates` client — one
 * adapter file to fix if the backend relocates the tag on a regen.
 */
import {
  hrOnboardingTemplatesAddTemplateStage,
  hrOnboardingTemplatesAddTemplateTask,
  hrOnboardingTemplatesApplyOnboardingTemplate,
  hrOnboardingTemplatesCreateOnboardingTemplate,
  hrOnboardingTemplatesDeleteOnboardingTemplate,
  hrOnboardingTemplatesDeleteTemplateStage,
  hrOnboardingTemplatesDeleteTemplateTask,
  hrOnboardingTemplatesGetOnboardingTemplate,
  hrOnboardingTemplatesListOnboardingTemplates,
  hrOnboardingTemplatesUpdateOnboardingTemplate,
  hrOnboardingTemplatesUpdateTemplateStage,
  hrOnboardingTemplatesUpdateTemplateTask,
} from "@/shared/api/generated/hr-onboarding-templates/hr-onboarding-templates";

import type {
  HrOnboardingTemplatesListOnboardingTemplatesParams,
  OnboardingApply,
  OnboardingTemplateCreate,
  OnboardingTemplateStageCreate,
  OnboardingTemplateStageUpdate,
  OnboardingTemplateTaskCreate,
  OnboardingTemplateTaskUpdate,
  OnboardingTemplateUpdate,
} from "../model/types";

export const hrOnboardingTemplatesApi = {
  list: (params?: HrOnboardingTemplatesListOnboardingTemplatesParams) =>
    hrOnboardingTemplatesListOnboardingTemplates(params),
  get: (uuid: string) => hrOnboardingTemplatesGetOnboardingTemplate(uuid),
  create: (data: OnboardingTemplateCreate) => hrOnboardingTemplatesCreateOnboardingTemplate(data),
  update: (uuid: string, data: OnboardingTemplateUpdate) =>
    hrOnboardingTemplatesUpdateOnboardingTemplate(uuid, data),
  remove: (uuid: string) => hrOnboardingTemplatesDeleteOnboardingTemplate(uuid),
  apply: (uuid: string, data: OnboardingApply) =>
    hrOnboardingTemplatesApplyOnboardingTemplate(uuid, data),

  addStage: (templateUuid: string, data: OnboardingTemplateStageCreate) =>
    hrOnboardingTemplatesAddTemplateStage(templateUuid, data),
  updateStage: (stageUuid: string, data: OnboardingTemplateStageUpdate) =>
    hrOnboardingTemplatesUpdateTemplateStage(stageUuid, data),
  removeStage: (stageUuid: string) => hrOnboardingTemplatesDeleteTemplateStage(stageUuid),

  addTask: (stageUuid: string, data: OnboardingTemplateTaskCreate) =>
    hrOnboardingTemplatesAddTemplateTask(stageUuid, data),
  updateTask: (taskUuid: string, data: OnboardingTemplateTaskUpdate) =>
    hrOnboardingTemplatesUpdateTemplateTask(taskUuid, data),
  removeTask: (taskUuid: string) => hrOnboardingTemplatesDeleteTemplateTask(taskUuid),
};
