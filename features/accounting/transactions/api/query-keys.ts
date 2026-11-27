/**
 * Ledger transactions TanStack Query key factory.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("accounting", "transactions");

export const transactionKeys = {
  ...base,
  categories: (scopeKey: QueryScope) => base.sub(scopeKey, "categories"),
};
