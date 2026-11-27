import type { ArBatchSummaryRead } from "@/shared/api/generated/models";

/** Factor UUID for contacts / factor-scoped APIs on a batch row. */
export function getArBatchFactorUuid(
  batch: Pick<ArBatchSummaryRead, "company_factor">,
): string | null {
  return batch.company_factor?.uuid ?? null;
}
