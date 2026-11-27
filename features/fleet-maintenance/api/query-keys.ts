/** Query-key factory for Fleet Maintenance (company-scoped). */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("fleet-maintenance");

export const fleetMaintenanceKeys = {
  ...base,
  calendar: (scopeKey: QueryScope, params: unknown) => base.sub(scopeKey, "calendar", params),
  counts: (scopeKey: QueryScope, params: unknown) => base.sub(scopeKey, "counts", params),
  records: (scopeKey: QueryScope, uuid: string) => base.sub(scopeKey, "records", uuid),
};
