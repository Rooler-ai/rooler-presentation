/** Query-key factory for the procedures catalog (company-scoped). */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("procedures");

export const proceduresKeys = {
  ...base,
  categories: (scopeKey: QueryScope) => base.sub(scopeKey, "categories"),
  procedures: (scopeKey: QueryScope, categoryUuid: string | null) =>
    base.sub(scopeKey, "list", categoryUuid ?? "all"),
};
