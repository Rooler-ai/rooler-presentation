/**
 * Offboarding reason entity: the read every reason picker shares (starting,
 * editing or completing an offboarding, unassigning to the pool). The catalog
 * itself is managed in `features/hr-offboarding-templates`.
 */
export { offboardingReasonKeys } from "./api/query-keys";
export { useOffboardingReasonsQuery } from "./hooks/use-offboarding-reasons-query";
export type { OffboardingReasonRead } from "@/shared/api/generated/models";
