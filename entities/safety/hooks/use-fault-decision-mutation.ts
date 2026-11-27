import { useMutation, useQueryClient } from "@tanstack/react-query";

import { claimsDecideIncidentFault } from "@/shared/api/generated/claims/claims";
import type { FaultDecide } from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";

import { safetyKeys } from "../api/query-keys";

/**
 * "Decide fault" / "Change decision" — `POST /safety/incident-files/{uuid}/fault`
 * → the whole `IncidentFileRead`. The answer goes straight into the file's
 * cached detail (the file page and the claim page share that key); the
 * incident files and the claims (each claim's fault row, its activity, the
 * list's Fault column) are refetched. The dialog decides what the user sees
 * on a failure.
 */
export const useFaultDecisionMutation = (fileUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (body: FaultDecide) => claimsDecideIncidentFault(fileUuid, body),
    onSuccess: (file) => {
      queryClient.setQueryData(safetyKeys.detail(scopeKey, "incident_files", fileUuid), file);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "incident_files") }),
        queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "claims") }),
        queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "crashes") }),
      ]);
    },
  });
};
