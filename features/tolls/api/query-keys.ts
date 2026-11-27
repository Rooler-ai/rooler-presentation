/**
 * Tolls TanStack Query key factory — public contract of the feature.
 * External code may import only this module to invalidate the cache without
 * pulling in UI or hooks.
 */
import { createQueryKeys } from "@/shared/api/create-query-keys";

export const tollKeys = createQueryKeys("tolls");
