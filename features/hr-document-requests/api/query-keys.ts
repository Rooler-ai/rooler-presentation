/**
 * Company-wide hiring document requests — TanStack Query key factory
 * (`GET /hr/hiring/document-requests`, docs/guides/hr/09-documents-dqf.md).
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("hr-document-requests");

export const hrDocumentRequestsKeys = {
  ...base,
  /** One tab badge: the row total for a status over the board's other filters. */
  count: (scopeKey: QueryScope, params: unknown) => base.sub(scopeKey, "count", params),
};
