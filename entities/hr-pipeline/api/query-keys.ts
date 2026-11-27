import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("hr-pipeline");

/** HR pipeline TanStack Query key factory (company-scoped). */
export const hrPipelineKeys = {
  ...base,
  sources: (scopeKey: QueryScope) => base.sub(scopeKey, "sources"),
  /** A source's lead webhook at one company — it differs per company, so the company is in the key. */
  sourceWebhook: (scopeKey: QueryScope, companyUuid: string, sourceUuid: string) =>
    base.sub(scopeKey, "source-webhook", companyUuid, sourceUuid),
};
