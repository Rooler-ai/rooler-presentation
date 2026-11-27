/** Teams TanStack Query key factory (company-scoped). */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("teams");

export const teamKeys = {
  ...base,
  /** Whole team roster, drained across pages — powers the org chart. */
  allTeams: (scopeKey: QueryScope) => base.sub(scopeKey, "all"),
};
