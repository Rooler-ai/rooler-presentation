import { useMutation, useQueryClient } from "@tanstack/react-query";

import { downloadSafetyBlob, safetyKeys } from "@/entities/safety";
import { logger } from "@/shared/lib";
import { useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";

import {
  addPtiTemplateStep,
  listViolations,
  violationFilterParams,
} from "../api/violations-requests";
import type { SuggestedStep } from "../lib/violation-insights";
import type { ViolationTableFilters } from "../model/types";

const CSV_NAME = "violations.csv";

/** "Download CSV": the filtered set (`format=csv`, no grouping, no paging). */
export const useDownloadViolationsCsv = () =>
  useMutation({
    mutationFn: (filters: ViolationTableFilters) =>
      downloadSafetyBlob(
        (options) => listViolations({ ...violationFilterParams(filters), format: "csv" }, options),
        CSV_NAME,
      ),
    onSuccess: ({ filename, rowCount }) => {
      showSuccessToast(
        rowCount === null
          ? `Downloaded ${filename}`
          : `Downloaded ${filename}, ${rowCount} ${rowCount === 1 ? "row" : "rows"} with their inspection report numbers`,
      );
    },
    onError: (error) => showApiErrorToast(error, "Couldn't download the violations CSV"),
  });

/**
 * A code card's "Add …" — the suggested step on one checklist. Refetches the
 * insights (the card then says the checklist checks it, once the daily job
 * recomputes) and the PTI templates (`fleet-pti`'s root, by its literal key:
 * a feature may not import another feature's key factory).
 */
export const useAddPtiCheck = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ templateUuid, step }: { templateUuid: string; step: SuggestedStep }) =>
      addPtiTemplateStep(templateUuid, step),
    onSuccess: (_res, { step }) => {
      showSuccessToast(`“${step.label}” added to the checklist`);
      for (const key of [
        safetyKeys.sub(scopeKey, "violations", "insights"),
        ["fleet-pti", scopeKey ?? "none"],
      ]) {
        void queryClient.invalidateQueries({ queryKey: key }).catch(logger.captureException);
      }
    },
    onError: (error) => showApiErrorToast(error, "Couldn't add the step to the checklist"),
  });
};
