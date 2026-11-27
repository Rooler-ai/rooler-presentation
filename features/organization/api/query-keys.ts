import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("organization");

export const organizationKeys = {
  ...base,
  /** The org summary (`GET /core/organization`) — identity + companies list. */
  summary: (scopeKey: QueryScope) => base.sub(scopeKey, "summary"),
  /** One company's full record (`GET /core/companies/{uuid}`). */
  company: (scopeKey: QueryScope, companyUuid: string) =>
    base.sub(scopeKey, "company", companyUuid),
};
