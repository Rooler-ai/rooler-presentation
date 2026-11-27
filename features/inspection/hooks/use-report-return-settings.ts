import { useMutation, useQueryClient } from "@tanstack/react-query";

import { safetyKeys } from "@/entities/safety";
import type { ReturnPolicyUpsert } from "@/shared/api/generated/models";
import { inspectionsSaveReportReturnPolicy } from "@/shared/api/generated/inspections/inspections";

import { inspectionsKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/**
 * Administration › Safety › Roadside report returns — save one state's answer
 * (`PUT /safety/settings/report-return-policies/{state_code}`, `inspection:update`).
 * The answer is re-applied to that state's signed reports not sent yet, so both
 * close-out surfaces refetch: the `inspections` slice (its `return-policies` list
 * and every close-out) and the Safety › Inspections board, compliance and tab
 * badges (`safetyKeys`), plus the truck overview banner. The error is the
 * caller's to show with `showApiErrorToast`.
 */
export function useSaveReportReturnPolicySettingMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["safety", "settings", "report-return-policy"],
    mutationFn: ({ stateCode, body }: { stateCode: string; body: ReturnPolicyUpsert }) =>
      inspectionsSaveReportReturnPolicy(stateCode, body),
    onSuccess: () => {
      for (const queryKey of [
        inspectionsKeys.all(scopeKey),
        safetyKeys.area(scopeKey, "inspections"),
        safetyKeys.area(scopeKey, "compliance"),
        safetyKeys.summary(scopeKey),
        ["trucks", scopeKey ?? "none", "overview"],
      ]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}
