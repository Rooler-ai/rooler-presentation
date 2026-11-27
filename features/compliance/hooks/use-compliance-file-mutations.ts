import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { ComplianceRecordUpsert } from "@/shared/api/generated/models";

import { complianceApi } from "../api";
import { complianceKeys } from "../api/query-keys";

/**
 * Upsert a file's compliance record. On success, refreshes compliance data
 * (files + board) without closing the modal.
 */
export const usePatchComplianceFileMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ fileUuid, payload }: { fileUuid: string; payload: ComplianceRecordUpsert }) =>
      complianceApi.updateFile(fileUuid, payload),

    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: complianceKeys.all(scopeKey),
      });
    },
  });
};
