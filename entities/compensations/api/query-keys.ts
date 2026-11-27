import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

import type { CompensationSource } from "../model/types";

const base = createQueryKeys("compensations");

/**
 * Not nested under each source feature's own `all(scopeKey)` key — editing
 * a work order's or inspection's own fields doesn't change its
 * compensations, and each mutation below already invalidates its own
 * specific key on success, so that coupling was never load-bearing.
 */
export const compensationKeys = {
  ...base,
  list: (scopeKey: QueryScope, source: CompensationSource, sourceUuid: string) =>
    base.sub(scopeKey, source, sourceUuid),
};
