/**
 * Toll devices TanStack Query key factory — public contract of the feature.
 * External code may import only this module to invalidate the cache.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("toll-devices");

export const tollDeviceKeys = {
  ...base,
  /**
   * Mount history. One endpoint answers it from either end — a tag's mounts,
   * or the tags a truck or driver has carried — so the direction is part of
   * the key.
   */
  assignments: (scopeKey: QueryScope, by: "device" | "truck" | "driver", uuid: string) =>
    base.sub(scopeKey, "assignments", by, uuid),
};
