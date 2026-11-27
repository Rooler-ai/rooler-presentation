import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { createQueryKeys } from "@/shared/api/create-query-keys";
import {
  claimsGetClaimDocuments,
  claimsGetClaimLetter,
} from "@/shared/api/generated/claims/claims";
import { fileManagementListFilesAndFolders } from "@/shared/api/generated/file-management/file-management";
import type {
  FileManagementListFilesAndFoldersParams,
  FolderRead,
} from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { claimDetailKeys } from "../../api/query-keys";

/**
 * The files feature's root, rebuilt here (no feature → feature import). The
 * folder listing below sits on the files feature's own owner key
 * (`filesKeys.owner(scope, "claims", uuid)`), so the folder tiles and this
 * filter share one cached listing and an upload or delete there refreshes both.
 */
const filesRoot = createQueryKeys("files");

const documentsKey = (scopeKey: ReturnType<typeof useScopeKey>, claimUuid: string) =>
  [...claimDetailKeys.detail(scopeKey, claimUuid), "documents"] as const;

/**
 * `GET /claims/{uuid}/documents` → letters, then the claim's files newest first,
 * each with the entry it came from. Under the claim's detail key, so every
 * claim write (and the claims realtime) refreshes it.
 */
export const useClaimDocumentsQuery = (claimUuid: string) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);
  return useQuery({
    queryKey: documentsKey(scopeKey, claimUuid),
    queryFn: ({ signal }) => claimsGetClaimDocuments(claimUuid, { signal }),
    enabled: Boolean(scopeKey && claimUuid) && canRead,
  });
};

/**
 * The claim's folders from the file manager — only the claim kind's folders
 * (plus any other that already holds a file), each with `restricted` and the
 * files this viewer may see. Same key and shape as the files feature's
 * `useFilesQuery({ ownerType: "claims" })`.
 */
export const useClaimFoldersQuery = (claimUuid: string) => {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const query = useQuery<FolderRead[]>({
    queryKey: filesRoot.sub(scopeKey, "owner", "claims", claimUuid),
    queryFn: async () => {
      const response = await fileManagementListFilesAndFolders({
        owner_type: "claims",
        owner_uuid: claimUuid,
        page: 1,
        limit: 100,
      } as FileManagementListFilesAndFoldersParams);
      return response.folders;
    },
    enabled: Boolean(scopeKey && claimUuid),
  });

  // A file uploaded or deleted through the folder tiles refreshes the listing
  // only; the files list reads `/documents`, so follow the listing.
  // The first listing arrives with `/documents` itself; only later ones refetch it.
  const updatedAt = query.dataUpdatedAt;
  const seen = useRef(0);
  useEffect(() => {
    const first = seen.current === 0;
    seen.current = updatedAt;
    if (!updatedAt || first) return;
    void queryClient
      .invalidateQueries({ queryKey: documentsKey(scopeKey, claimUuid), refetchType: "active" })
      .catch((error: unknown) =>
        logger.captureException(error, { source: "safety-claim-detail/documents-refresh" }),
      );
  }, [updatedAt, queryClient, scopeKey, claimUuid]);

  return query;
};

/** `GET /claims/{uuid}/letters/{letter_uuid}`: the letter's text and its PDF — asked for on "View". */
export const useClaimLetterQuery = (claimUuid: string, letterUuid: string, enabled: boolean) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: [...documentsKey(scopeKey, claimUuid), "letter", letterUuid] as const,
    queryFn: ({ signal }) => claimsGetClaimLetter(claimUuid, letterUuid, { signal }),
    enabled: Boolean(scopeKey && claimUuid && letterUuid) && enabled,
  });
};
