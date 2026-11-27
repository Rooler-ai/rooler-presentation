/** HR Leave Requests TanStack Query key factory (company-scoped). */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("hr-leave-requests");

export const hrLeaveRequestsKeys = {
  ...base,
  calendar: (scopeKey: QueryScope, scope: string) => base.sub(scopeKey, "calendar", scope),
  settings: (scopeKey: QueryScope) => base.sub(scopeKey, "settings"),
  offboardingReasons: (scopeKey: QueryScope) => base.sub(scopeKey, "offboarding-reasons"),
  offboardingTemplates: (scopeKey: QueryScope) => base.sub(scopeKey, "offboarding-templates"),
};
