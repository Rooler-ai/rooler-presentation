/**
 * Driver contracts TanStack Query key factory.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("accounting", "driver-contracts");

export const driverContractKeys = {
  ...base,
  driverOptions: <TParams>(scopeKey: QueryScope, params: TParams) =>
    base.sub(scopeKey, "driver-options", params),
};
