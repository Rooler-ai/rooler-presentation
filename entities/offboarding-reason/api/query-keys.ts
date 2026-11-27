import { createQueryKeys } from "@/shared/api/create-query-keys";

/**
 * Exit-reason keys. The same root as the templates builder's keys
 * (`features/hr-offboarding-templates`), so a reason save refreshes every picker.
 */
export const offboardingReasonKeys = createQueryKeys("hr-offboarding-templates");
