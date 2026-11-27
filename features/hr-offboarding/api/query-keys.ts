/** HR Offboarding (Processes) — TanStack Query key factory (company-scoped). */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("hr-offboarding");

export const hrOffboardingKeys = {
  ...base,
  dashboard: (scopeKey: QueryScope) => base.sub(scopeKey, "dashboard"),
  pipeline: (scopeKey: QueryScope) => base.sub(scopeKey, "pipeline"),
};
