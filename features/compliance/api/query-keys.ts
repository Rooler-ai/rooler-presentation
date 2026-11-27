import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("compliance");

export const complianceKeys = {
  ...base,
  files: (scopeKey: QueryScope, folderUuid: string, ownerUuid: string) =>
    base.sub(scopeKey, "files", folderUuid, ownerUuid),
};
