/**
 * Fleet map TanStack Query key factory — public contract of the feature. The
 * realtime handlers patch and invalidate through it.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("fleet-map");

export const fleetMapKeys = {
  ...base,
  trucks: (scopeKey: QueryScope) => base.sub(scopeKey, "trucks"),
};
