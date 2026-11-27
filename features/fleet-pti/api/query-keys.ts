/** Query-key factory for Fleet PTI (templates, schedules, occurrences — company-scoped). */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("fleet-pti");

const schedules = (scopeKey: QueryScope) => base.sub(scopeKey, "schedules");
const occurrences = (scopeKey: QueryScope) => base.sub(scopeKey, "occurrences");

export const fleetPtiKeys = {
  ...base,

  schedules,
  schedulesList: (scopeKey: QueryScope, params: unknown) =>
    [...schedules(scopeKey), "list", params] as const,
  scheduleDetail: (scopeKey: QueryScope, uuid: string) =>
    [...schedules(scopeKey), "detail", uuid] as const,

  occurrences,
  occurrencesList: (scopeKey: QueryScope, params: unknown) =>
    [...occurrences(scopeKey), "list", params] as const,
  occurrenceDetail: (scopeKey: QueryScope, uuid: string) =>
    [...occurrences(scopeKey), "detail", uuid] as const,
};
