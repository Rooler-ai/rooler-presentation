/**
 * Charge tariffs TanStack Query key factory — public contract of the feature.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("accounting", "charge-tariffs");

export const chargeTariffKeys = {
  ...base,
  /** Candidates a tariff would enroll — invalidated by enroll/re-apply too. */
  candidates: (scopeKey: QueryScope, tariffUuid: string) =>
    base.sub(scopeKey, "candidates", tariffUuid),
  /** Re-apply preview — never cached across opens, but keyed for invalidation. */
  reapplyPreview: (scopeKey: QueryScope, tariffUuid: string) =>
    base.sub(scopeKey, "reapply-preview", tariffUuid),
};
