"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { CompanyFolderCreate, CompanyFolderUpdate } from "@/shared/api/generated/models";

import { companyFoldersApi } from "../api/company-folders";
import { companyFoldersKeys } from "../api/query-keys";

const useInvalidateCompanyFolders = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => void queryClient.invalidateQueries({ queryKey: companyFoldersKeys.all(scopeKey) });
};

/**
 * `POST /core/file-manager/company-folders`. A ROOT folder carries
 * `company_uuid` under several companies (the caller adds it with
 * `withCompanyUuid`; under one the backend defaults to it); a subfolder sends
 * none — the backend takes the parent's company and ignores the field.
 */
export const useCreateCompanyFolderMutation = () => {
  const invalidate = useInvalidateCompanyFolders();
  return useMutation({
    mutationFn: (data: CompanyFolderCreate) => companyFoldersApi.create(data),
    onSuccess: invalidate,
  });
};

export const useUpdateCompanyFolderMutation = () => {
  const invalidate = useInvalidateCompanyFolders();
  return useMutation({
    mutationFn: ({ folderUuid, data }: { folderUuid: string; data: CompanyFolderUpdate }) =>
      companyFoldersApi.update(folderUuid, data),
    onSuccess: invalidate,
  });
};

export const useDeleteCompanyFolderMutation = () => {
  const invalidate = useInvalidateCompanyFolders();
  return useMutation({
    mutationFn: (folderUuid: string) => companyFoldersApi.remove(folderUuid),
    onSuccess: invalidate,
  });
};
