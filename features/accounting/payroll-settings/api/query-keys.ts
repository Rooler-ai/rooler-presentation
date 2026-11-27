/**
 * Payroll settings TanStack Query key factory. The endpoint is a per-company
 * singleton, so there is no per-record key — `detail` is the single entry,
 * keyed by the company it belongs to (next to the scope, so a reader from a
 * multi-company scope never aliases two companies' rows).
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("accounting", "payroll-settings");

export const payrollSettingsKeys = {
  ...base,
  detail: (scopeKey: QueryScope, companyUuid: string | null) =>
    base.sub(scopeKey, "detail", companyUuid ?? "none"),
};
