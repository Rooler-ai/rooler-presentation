/**
 * Fuel TanStack Query key factory — public contract.
 *
 * External code may import only this module to invalidate the feature's cache
 * without pulling UI or hooks.
 */
import { createQueryKeys } from "@/shared/api/create-query-keys";

export const fuelKeys = createQueryKeys("fuel");
