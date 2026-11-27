/** HR › Contracts › Requests — TanStack Query key factory (company-scoped). */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("hr-contract-requests");

export const contractRequestKeys = {
  ...base,
  /** The "waiting" badge on the Requests tab — under `all`, so a decision refreshes it. */
  pendingCount: (scopeKey: QueryScope) => base.sub(scopeKey, "pending-count"),
  /** Offboarding templates for a driver termination's approval (no templates entity exists). */
  offboardingTemplates: (scopeKey: QueryScope) => base.sub(scopeKey, "offboarding-templates"),
};
