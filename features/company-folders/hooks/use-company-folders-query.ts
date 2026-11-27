"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { companyFoldersApi } from "../api/company-folders";
import { companyFoldersKeys } from "../api/query-keys";
import type { CompanyFolderOwnerType } from "../model/owner-types";

/**
 * One document category's root level: system + the company's own category
 * folders in one list. Shares its key with the tree's lazy `fetchQuery` for
 * the root, so the header count and the first tree level are one request,
 * not two.
 */
export const useCompanyRootFoldersQuery = (ownerType: CompanyFolderOwnerType) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: companyFoldersKeys.category(scopeKey, ownerType),
    queryFn: () => companyFoldersApi.listCategoryFolders(ownerType),
  });
};

/**
 * One folder's detail row — the only response where `files_count` /
 * `owners_count` are filled (list rows and system folders carry `null`).
 * Drives the pre-delete warning ("12 files used by 37 drivers").
 */
export const useCompanyFolderDetailQuery = (folderUuid: string | null) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: companyFoldersKeys.detail(scopeKey, folderUuid ?? "none"),
    queryFn: () => companyFoldersApi.getFolder(folderUuid as string),
    enabled: Boolean(folderUuid),
  });
};
