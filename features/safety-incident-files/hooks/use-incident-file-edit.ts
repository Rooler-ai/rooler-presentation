import { useMutation, useQueryClient } from "@tanstack/react-query";

import { safetyKeys } from "@/entities/safety";
import {
  claimsDeleteIncidentFile,
  claimsEditIncidentFile,
} from "@/shared/api/generated/claims/claims";
import type { IncidentFileRead, IncidentFileUpdate } from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";

import { incidentFileKeys, incidentFileWriteKeys } from "../api/incident-file-keys";

/**
 * Edit a file (`PATCH /safety/incident-files/{uuid}`, handoff 45) →
 * `IncidentFileRead`. The answer goes straight into the file's caches (by uuid
 * and, for a crash file, by crash); then everything a file write moves
 * refetches — the list, the Activity tab's "File edited" line, and the hold
 * (a new driver, unit or date widens it).
 */
export const useEditIncidentFileMutation = (fileUuid: string, crashUuid: string | null) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (body: IncidentFileUpdate) => claimsEditIncidentFile(fileUuid, body),
    onSuccess: (file: IncidentFileRead) => {
      queryClient.setQueryData(incidentFileKeys.byUuid(scopeKey, fileUuid), file);
      if (crashUuid) queryClient.setQueryData(incidentFileKeys.byCrash(scopeKey, crashUuid), file);
      return Promise.all(
        incidentFileWriteKeys(scopeKey).map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
};

/**
 * Delete a file opened by mistake (`DELETE /safety/incident-files/{uuid}`,
 * 204, a soft delete). On success the `incident_files` caches are only marked
 * stale (`refetchType: "none"`): the file's own page is still mounted while it
 * navigates away, and a refetch would answer 404 there. The list refetches
 * when it mounts. A 409's sentence is the caller's toast; the file is then
 * refetched so `can_delete` / `delete_blocked_reason` catch up.
 */
export const useDeleteIncidentFileMutation = (fileUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: () => claimsDeleteIncidentFile(fileUuid),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: safetyKeys.area(scopeKey, "incident_files"),
        refetchType: "none",
      }),
    onError: () =>
      queryClient.invalidateQueries({ queryKey: incidentFileKeys.byUuid(scopeKey, fileUuid) }),
  });
};
