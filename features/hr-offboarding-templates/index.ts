/**
 * HR Offboarding Templates — builder for the exit checklist a departing
 * driver walks through. List page + vertical-timeline builder with per-stage
 * tasks. Also owns the exit-reason catalog adapter, which the backend serves
 * under the same tag.
 */
export {
  OffboardingTemplatesBoard,
  type OffboardingTemplatesBoardProps,
} from "./ui/offboarding-templates-board";
export {
  OffboardingTemplateBuilder,
  type OffboardingTemplateBuilderProps,
} from "./ui/offboarding-template-builder";

export { useOffboardingReasonsQuery } from "./hooks/use-offboarding-reasons-query";
export { useOffboardingTemplatesQuery } from "./hooks/use-offboarding-templates-query";

export type { OffboardingTemplateListRead, OffboardingTemplateRead } from "./model/types";
