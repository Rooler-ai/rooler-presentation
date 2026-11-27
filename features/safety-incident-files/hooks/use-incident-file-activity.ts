import { useCallback, useState } from "react";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { createQueryKeys } from "@/shared/api/create-query-keys";
import {
  claimsAddIncidentFileActivity,
  claimsIncidentFileAiSummary,
  claimsListIncidentFileActivities,
} from "@/shared/api/generated/claims/claims";
import type { IncidentFileActivityCreate } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast } from "@/shared/ui";

import { incidentFileActivityKeys } from "../api/incident-file-activity-keys";
import { incidentFileWriteKeys } from "../api/incident-file-keys";
import { uploadActivityFiles, type ActivityUploadOwner } from "../api/upload-activity-files";
import type { FileActivityChip } from "../lib/file-activity";

/** Entries per page ("Load more" asks for the next). */
const PAGE_SIZE = 50;

/** The Files section's root (`features/files` keys), rebuilt here: no feature → feature import. */
const filesRoot = createQueryKeys("files");

/**
 * The file's Activity, one chip at a time (`GET /incident-files/{uuid}/activities`),
 * paged: "Load more" fetches `meta.page + 1` while `meta.has_next`. The counts
 * are counted before the chip filter, so read them from the first page. The
 * previous chip stays on screen while the next one loads.
 */
export const useIncidentFileActivityQuery = (fileUuid: string, chip: FileActivityChip) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);

  return useInfiniteQuery({
    queryKey: incidentFileActivityKeys.list(scopeKey, fileUuid, chip),
    queryFn: ({ pageParam, signal }) =>
      claimsListIncidentFileActivities(
        fileUuid,
        { category: chip === "all" ? undefined : chip, page: pageParam, limit: PAGE_SIZE },
        { signal },
      ),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.has_next ? last.meta.page + 1 : undefined),
    placeholderData: keepPreviousData,
    enabled: Boolean(scopeKey && fileUuid) && canRead,
  });
};

/**
 * Log an entry (`POST /incident-files/{uuid}/activities`, 201). Refetches what
 * a file write moves: the list (under `incident_files`), the file itself and
 * the claims area (an entry on a claim shows on the claim page too).
 * Errors are the caller's: a 422 goes on its field.
 */
export const useAddIncidentFileActivity = (fileUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (body: IncidentFileActivityCreate) => claimsAddIncidentFileActivity(fileUuid, body),
    onSuccess: () =>
      Promise.all(
        incidentFileWriteKeys(scopeKey).map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
};

/**
 * Upload a logged document's files to the file manager first (on a claim → its
 * documents; on the whole file → the crash's), then hand their uuids to the
 * entry. Resolves `null` when the upload failed (already toasted), `[]` when
 * nothing was picked.
 */
export const useUploadActivityFiles = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const [isUploading, setUploading] = useState(false);

  const upload = useCallback(
    async (owner: ActivityUploadOwner, files: (File | null | undefined)[]) => {
      const picked = files.filter((f): f is File => Boolean(f));
      if (picked.length === 0) return [];
      setUploading(true);
      try {
        const uuids = await uploadActivityFiles(owner, picked);
        void queryClient
          .invalidateQueries({ queryKey: filesRoot.all(scopeKey) })
          .catch(logger.captureException);
        return uuids;
      } catch (error) {
        logger.captureException(error, { source: "safety-incident-files/activity-upload" });
        showApiErrorToast(error, "Couldn't upload the file");
        return null;
      } finally {
        setUploading(false);
      }
    },
    [scopeKey, queryClient],
  );

  return { upload, isUploading };
};

/**
 * "Analyze with AI" (`POST /incident-files/{uuid}/ai-summary`). Nothing is
 * saved: every click writes a new summary. The card shows a failure inline
 * (the 503 "AI summaries aren't set up for this workspace yet." as sent).
 */
export const useIncidentFileAiSummary = (fileUuid: string) =>
  useMutation({ mutationFn: () => claimsIncidentFileAiSummary(fileUuid) });
