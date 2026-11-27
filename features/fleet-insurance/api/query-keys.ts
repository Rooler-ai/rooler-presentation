/**
 * Fleet insurance TanStack Query key factory — public contract
 * (`docs/guides/fleet/05`–`07`).
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("fleet-insurance");

export const fleetInsuranceKeys = {
  ...base,
  /** The company's coverages (insurance policies) — `GET /safety/claims/insurance-policies`. */
  coverages: (scopeKey: QueryScope) => base.sub(scopeKey, "coverages"),
  /** Policies above their coverages — `GET /fleet/insurance/policies`. */
  policiesAll: (scopeKey: QueryScope) => base.sub(scopeKey, "policies"),
  policies: (scopeKey: QueryScope, params: Record<string, unknown>) =>
    base.sub(scopeKey, "policies", "list", params),
  policy: (scopeKey: QueryScope, policyUuid: string) =>
    base.sub(scopeKey, "policies", "detail", policyUuid),
  /** Units on policies on a date — `GET /fleet/insurance/coverage`. */
  coverageLookup: (scopeKey: QueryScope, params: Record<string, unknown>) =>
    base.sub(scopeKey, "coverage-lookup", params),
  /** ACORD 129 column order + labels. */
  acordFields: (scopeKey: QueryScope) => base.sub(scopeKey, "acord-fields"),
  noticesAll: (scopeKey: QueryScope) => base.sub(scopeKey, "notices"),
  notices: (scopeKey: QueryScope, params: Record<string, unknown>) =>
    base.sub(scopeKey, "notices", "list", params),
  notice: (scopeKey: QueryScope, noticeUuid: string) =>
    base.sub(scopeKey, "notices", "detail", noticeUuid),
  reportsAll: (scopeKey: QueryScope) => base.sub(scopeKey, "reports"),
  reports: (scopeKey: QueryScope, params: Record<string, unknown>) =>
    base.sub(scopeKey, "reports", "list", params),
  report: (scopeKey: QueryScope, reportUuid: string) =>
    base.sub(scopeKey, "reports", "detail", reportUuid),
  documentsAll: (scopeKey: QueryScope) => base.sub(scopeKey, "documents"),
  documents: (scopeKey: QueryScope, params: Record<string, unknown>) =>
    base.sub(scopeKey, "documents", "list", params),
  document: (scopeKey: QueryScope, documentUuid: string) =>
    base.sub(scopeKey, "documents", "detail", documentUuid),
  matchRate: (scopeKey: QueryScope, params: Record<string, unknown>) =>
    base.sub(scopeKey, "documents", "match-rate", params),
  scheduleCheck: (scopeKey: QueryScope) => base.sub(scopeKey, "schedule-check"),
  liability: (scopeKey: QueryScope) => base.sub(scopeKey, "liability"),
};
