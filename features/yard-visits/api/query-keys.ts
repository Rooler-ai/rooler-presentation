import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("yard-visits");

export const yardVisitKeys = {
  root: base.all,
  list: (scopeKey: QueryScope, params: unknown) => [...base.all(scopeKey), "list", params] as const,
  detail: (scopeKey: QueryScope, uuid: string) => [...base.all(scopeKey), "detail", uuid] as const,
  settings: (scopeKey: QueryScope, companyUuid: string | null) =>
    [...base.all(scopeKey), "settings", companyUuid] as const,
};
