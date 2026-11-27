import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { companyFactorsApi } from "../api/company-factors";
import { factoringCompanyFactorsKeys } from "../api/query-keys";

export type UseCompanyFactorQueryOptions = {
  enabled?: boolean;
};

/**
 * The organization's factors. Rows are org-wide; `default_for_companies`,
 * `is_connected` and `factoring_integration_uuid` are resolved against the
 * SELECTION, hence the scope key. `enabled: false` defers a list a screen needs
 * only on demand (the AR create's factor dialog).
 */
export const useCompanyFactorsListQuery = (opts?: UseCompanyFactorQueryOptions) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: factoringCompanyFactorsKeys.list(scopeKey),
    queryFn: () => companyFactorsApi.listCompanyFactors(),
    enabled: Boolean(scopeKey) && (opts?.enabled ?? true),
  });
};

export const useCompanyFactorQuery = (
  factorUuid: string | null,
  opts?: UseCompanyFactorQueryOptions,
) => {
  const scopeKey = useScopeKey();
  const baseEnabled = Boolean(scopeKey) && Boolean(factorUuid);
  const enabled = opts?.enabled !== undefined ? baseEnabled && opts.enabled : baseEnabled;

  return useQuery({
    queryKey: factoringCompanyFactorsKeys.detail(scopeKey, factorUuid ?? ""),
    queryFn: () => companyFactorsApi.getCompanyFactor(factorUuid!),
    enabled,
  });
};
