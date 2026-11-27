/**
 * HR Offboarding Templates — type seam over the generated client.
 * Features import from here, not from `shared/api/generated/*` directly.
 *
 * Unlike onboarding templates, these have no `contract_type` — an exit
 * checklist isn't scoped by pay model.
 */
export type {
  HrOffboardingTemplatesListOffboardingTemplatesRouteParams,
  OffboardingReasonCreate,
  OffboardingReasonRead,
  OffboardingReasonUpdate,
  OffboardingTemplateCreate,
  OffboardingTemplateListRead,
  OffboardingTemplateRead,
  OffboardingTemplateStageCreate,
  OffboardingTemplateStageRead,
  OffboardingTemplateStageUpdate,
  OffboardingTemplateTaskCreate,
  OffboardingTemplateTaskRead,
  OffboardingTemplateTaskUpdate,
  OffboardingTemplateUpdate,
  PageOffboardingTemplateListRead,
} from "@/shared/api/generated/models";

export { OffboardingTaskOwner } from "@/shared/api/generated/models";
