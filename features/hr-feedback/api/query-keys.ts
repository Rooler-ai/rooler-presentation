/** HR Feedback TanStack Query key factory (company-scoped). */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("hr-feedback");

export const hrFeedbackKeys = {
  ...base,
  summary: (scopeKey: QueryScope) => base.sub(scopeKey, "summary"),
};
