"use client";

import { useQuery } from "@tanstack/react-query";
import { foldersListFolders } from "@/shared/api/generated/folders/folders";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { emailKeys } from "../api/query-keys";

export function useEmailFoldersQuery(grantUuid: string | undefined) {
  const scopeKey = useScopeKey();
  const canReadEmail = useCan(PERMISSIONS.EMAIL_READ);
  return useQuery({
    queryKey: emailKeys.folders(scopeKey, grantUuid ?? "none"),
    queryFn: () =>
      foldersListFolders({
        grant_uuid: grantUuid!,
        limit: 50,
      }),
    enabled: Boolean(scopeKey) && canReadEmail && Boolean(grantUuid),
    staleTime: 5 * 60 * 1000,
  });
}
