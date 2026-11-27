import { createQueryKeys } from "@/shared/api/create-query-keys";

/**
 * Onboarding-template keys (company-scoped) — the single factory: the
 * builder's own keys (`features/hr-onboarding-templates`) are this factory, so
 * a template save invalidates the pickers' options under the same root.
 */
export const onboardingTemplateKeys = createQueryKeys("hr-onboarding-templates");
