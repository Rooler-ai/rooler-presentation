import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";
import type { PayableMethod } from "@/shared/api/generated/models";

/**
 * Company prefixes TanStack Query key factory.
 */
export const companyPrefixesKeys = createQueryKeys("company-prefixes");

/**
 * Company payable methods TanStack Query key factory — one `detail` per
 * method, in place of a uuid.
 */
const payableMethodsBase = createQueryKeys("company-payable-methods");
export const companyPayableMethodsKeys = {
  all: payableMethodsBase.all,
  list: payableMethodsBase.lists,
  detail: (scopeKey: QueryScope, method: PayableMethod) =>
    payableMethodsBase.detail(scopeKey, method),
};

/**
 * Company routing configuration TanStack Query key factory.
 */
export const companyRoutingConfigKeys = createQueryKeys("company-routing-config");

/**
 * Company templates TanStack Query key factory. `detail` is scoped too: a
 * template fetched under one selection answers 404 under another.
 */
export const companyTemplatesKeys = createQueryKeys("company-templates");
