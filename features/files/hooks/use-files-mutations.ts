import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { OwnerType } from "@/features/files/api/files";

import { filesApi } from "../api/files";
import { filesKeys } from "../api/query-keys";

export function useUploadFilesMutation(params: { ownerType: OwnerType; ownerUuid: string }) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: async (vars: { folderUuid: string; files: File[] }) => {
      await filesApi.upload({
        ownerType: params.ownerType,
        ownerUuid: params.ownerUuid,
        folderUuid: vars.folderUuid,
        files: vars.files,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: filesKeys.owner(scopeKey, params.ownerType, params.ownerUuid),
      });
    },
  });
}

/**
 * Create a folder for an owner that has none — the upload endpoint requires a
 * `folder_uuid`, and only owner types the backend provisions come with one.
 */
export function useCreateFolderMutation(params: { ownerType: OwnerType; ownerUuid: string }) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (name: string) =>
      filesApi.createFolder({
        ownerType: params.ownerType,
        ownerUuid: params.ownerUuid,
        name,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: filesKeys.owner(scopeKey, params.ownerType, params.ownerUuid),
      });
    },
  });
}

export function useDeleteFileMutation(params: { ownerType: OwnerType; ownerUuid: string }) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: async (fileUuid: string) => {
      await filesApi.deleteFile(fileUuid);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: filesKeys.owner(scopeKey, params.ownerType, params.ownerUuid),
      });
    },
  });
}
