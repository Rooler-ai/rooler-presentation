/** HR Onboarding (Processes) — TanStack Query key factory (company-scoped). */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("hr-onboarding");

export const hrOnboardingKeys = {
  ...base,
  dashboard: (scopeKey: QueryScope) => base.sub(scopeKey, "dashboard"),
  pipeline: (scopeKey: QueryScope) => base.sub(scopeKey, "pipeline"),
};
