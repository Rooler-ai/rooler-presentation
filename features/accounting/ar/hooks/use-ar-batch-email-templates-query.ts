import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

import type { ArBatchEmailTemplatesResponse } from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";

import { accountingArBatchesListBatchEmailTemplates } from "@/shared/api/generated/accounting-—-ar-batches/accounting-—-ar-batches";
import { arBatchesKeys } from "../api/query-keys";

export type UseArBatchEmailTemplatesQueryOptions = Pick<
  UseQueryOptions<ArBatchEmailTemplatesResponse>,
  "enabled"
> & {
  /**
   * Preview the templates for these lines instead of the whole batch — what a
   * line-scoped resend will actually render. Omit for a whole-batch post.
   */
  loadUuids?: string[] | null;
};

/** Email subject/body templates for post-via-email compose (loaded when the form opens). */
export function useArBatchEmailTemplatesQuery(
  batchUuid: string | null | undefined,
  options?: UseArBatchEmailTemplatesQueryOptions,
) {
  const scopeKey = useScopeKey();
  const loadUuids = options?.loadUuids?.length ? options.loadUuids : undefined;
  const baseEnabled = Boolean(scopeKey) && Boolean(batchUuid);
  const enabled = options?.enabled !== undefined ? baseEnabled && options.enabled : baseEnabled;

  return useQuery({
    queryKey: arBatchesKeys.emailTemplates(scopeKey, batchUuid ?? "", loadUuids),
    queryFn: () =>
      accountingArBatchesListBatchEmailTemplates(
        batchUuid!,
        loadUuids ? { load_uuids: loadUuids } : undefined,
      ),
    enabled,
  });
}
