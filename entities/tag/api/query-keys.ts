import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("tags");

/** Cache keys for the generic `/tags` API. Company-scoped, mirrors `claimsKeys`. */
export const tagKeys = {
  ...base,
  list: (scopeKey: QueryScope, params: Record<string, unknown> = {}) => base.list(scopeKey, params),
  owner: (scopeKey: QueryScope, ownerType: string, ownerUuid: string) =>
    base.sub(scopeKey, "owner", ownerType, ownerUuid),
};
