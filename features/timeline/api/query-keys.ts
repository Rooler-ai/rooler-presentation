/**
 * Timeline TanStack Query key factory — public contract of the feature.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("timeline");

export const timelineKeys = {
  ...base,

  infinite: (scopeKey: QueryScope, ownerType: string, ownerUuid: string, limit: number) =>
    base.sub(scopeKey, "infinite", ownerType, ownerUuid, limit),
};
