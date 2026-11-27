import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("company-folders");

export const companyFoldersKeys = {
  ...base,
  children: (scopeKey: QueryScope, parentUuid: string) =>
    base.sub(scopeKey, "children", parentUuid),
  category: (scopeKey: QueryScope, ownerType: string) => base.sub(scopeKey, "category", ownerType),
  detail: (scopeKey: QueryScope, folderUuid: string) => base.sub(scopeKey, "detail", folderUuid),
};
