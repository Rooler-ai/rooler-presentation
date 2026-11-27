/**
 * HR Onboarding Templates — builder for the multi-stage workflow new hires
 * walk through. List page + vertical-timeline builder with per-stage tasks.
 */
export {
  OnboardingTemplatesBoard,
  type OnboardingTemplatesBoardProps,
} from "./ui/onboarding-templates-board";
export {
  OnboardingTemplateBuilder,
  type OnboardingTemplateBuilderProps,
} from "./ui/onboarding-template-builder";

export { useApplyOnboardingTemplateMutation } from "./hooks/use-onboarding-template-mutations";

export type { OnboardingTemplateListRead, OnboardingTemplateRead } from "./model/types";
