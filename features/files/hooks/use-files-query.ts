import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { Folder, OwnerType } from "@/features/files/api/files";

import { filesApi } from "../api/files";
import { filesKeys } from "../api/query-keys";

export function useFilesQuery(params: { ownerType: OwnerType; ownerUuid: string }) {
  const scopeKey = useScopeKey();

  return useQuery<Folder[]>({
    queryKey: filesKeys.owner(scopeKey, params.ownerType, params.ownerUuid),
    queryFn: async () => {
      const response = await filesApi.list(params);
      return response.folders;
    },
    enabled: Boolean(scopeKey) && Boolean(params.ownerUuid),
  });
}
