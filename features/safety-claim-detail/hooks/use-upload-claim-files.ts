import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { createQueryKeys } from "@/shared/api/create-query-keys";
import { logger } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";

import { uploadClaimFiles, type ClaimUploadFolder } from "../api/upload-claim-files";
import { useScopeKey } from "@/shared/tenancy";

/** The Files section's root (`features/files` keys), rebuilt here: no feature → feature import. */
const filesRoot = createQueryKeys("files");

/**
 * Upload the picked files into the claim's documents first (`folder`: one of the
 * kind's folders, e.g. a repair invoice into Repair Estimates), then hand their
 * uuids to the write. Resolves `null` when the upload failed (already toasted),
 * `[]` when nothing was picked.
 */
export const useUploadClaimFiles = (claimUuid: string, folder?: ClaimUploadFolder) => {
  const folderName = folder?.name;
  const folderFallback = folder?.fallback;
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const [isUploading, setUploading] = useState(false);

  const upload = useCallback(
    async (files: (File | null | undefined)[]): Promise<string[] | null> => {
      const picked = files.filter((f): f is File => Boolean(f));
      if (picked.length === 0) return [];
      setUploading(true);
      try {
        const uuids = await uploadClaimFiles(
          claimUuid,
          picked,
          folderName ? { name: folderName, fallback: folderFallback } : undefined,
        );
        void queryClient
          .invalidateQueries({ queryKey: filesRoot.all(scopeKey) })
          .catch(logger.captureException);
        return uuids;
      } catch (error) {
        logger.captureException(error, { source: "safety-claim-detail/upload" });
        showApiErrorToast(error, "Couldn't upload the file");
        return null;
      } finally {
        setUploading(false);
      }
    },
    [claimUuid, folderName, folderFallback, scopeKey, queryClient],
  );

  return { upload, isUploading };
};
