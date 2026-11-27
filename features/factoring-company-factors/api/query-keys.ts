import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

/**
 * Company factors (factoring) TanStack Query key factory. The list takes no
 * params, so `list` is the `lists` prefix itself; `detail` is scoped too — a
 * factor fetched under one selection answers 404 under another.
 *
 * `settings` is one company's default-factor singleton. The company uuid is in
 * the key next to the scope: one scope (`<org>|a,b`) can read both companies'
 * settings, and they must not alias. It sits under `all`, so the factors'
 * own invalidations (set-default, delete) refresh it too.
 */
const base = createQueryKeys("factoring-company-factors");
export const factoringCompanyFactorsKeys = {
  ...base,
  /**
   * Cross-scope prefix, for invalidation only — never a query key. A company's
   * default factor is read under every selection that includes it (the
   * settings page's `<org>|a`, the AR batch's `<org>|a,b` or `all`).
   */
  root: () => ["factoring-company-factors"] as const,
  list: (scopeKey: QueryScope) => base.lists(scopeKey),
  settings: (scopeKey: QueryScope, companyUuid: string | null) =>
    base.sub(scopeKey, "settings", companyUuid ?? "none"),
};
