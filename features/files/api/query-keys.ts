/**
 * Files TanStack Query key factory — public contract of the feature.
 */
import type { OwnerType } from "@/features/files/api/files";
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("files");

export const filesKeys = {
  ...base,
  owner: (scopeKey: QueryScope, ownerType: OwnerType, ownerUuid: string) =>
    base.sub(scopeKey, "owner", ownerType, ownerUuid),
};
