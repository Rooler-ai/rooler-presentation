/**
 * Invoice settings TanStack Query key factory.
 *
 * One record per company (singleton `GET`/`PUT`), so there is no list/detail
 * split — `settings` is the single cache entry per company. The company uuid
 * is part of the key next to the scope: the page is under one company today,
 * but a reader from a multi-company scope must not alias two companies' rows.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("accounting", "invoice-settings");

export const invoiceSettingsKeys = {
  ...base,
  settings: (scopeKey: QueryScope, companyUuid: string | null) =>
    base.sub(scopeKey, "settings", companyUuid ?? "none"),
};
