import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { billUnbilledCandidatesApi } from "../api/bills-requests";
import { billUnbilledCandidatesKeys } from "../api/query-keys";

/**
 * This bill's vendor's line items and deductions still waiting for a bill —
 * what `AttachLineItemPanel`/`AttachDeductionPanel` list. Read-only; writes
 * nothing (per the endpoint's own docstring).
 */
export function useBillUnbilledCandidatesQuery(billUuid: string) {
  const scopeKey = useScopeKey();
  const query = useQuery({
    queryKey: billUnbilledCandidatesKeys.all(scopeKey, billUuid),
    queryFn: () => billUnbilledCandidatesApi.list(billUuid),
    enabled: Boolean(scopeKey) && Boolean(billUuid),
  });
  return {
    ...query,
    lineItems: query.data?.line_items ?? [],
    deductions: query.data?.deductions ?? [],
  };
}
