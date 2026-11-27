import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { companyTemplatesApi } from "../api/company-templates";
import { companyTemplatesKeys } from "../api/query-keys";
import type { TemplatesCompanyListCompanyTemplatesParams } from "@/shared/api/generated/models";

export type CompanyTemplatesQueryParams = TemplatesCompanyListCompanyTemplatesParams;

export type UseCompanyTemplateQueryOptions = {
  enabled?: boolean;
};

export const useCompanyTemplatesQuery = (params: CompanyTemplatesQueryParams = {}) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: companyTemplatesKeys.list(scopeKey, params),
    queryFn: () => companyTemplatesApi.listCompanyTemplates(params),
    enabled: Boolean(scopeKey),
  });
};

export const useCompanyTemplateQuery = (
  companyTemplateUuid: string | null,
  opts?: UseCompanyTemplateQueryOptions,
) => {
  const scopeKey = useScopeKey();
  const baseEnabled = Boolean(scopeKey) && Boolean(companyTemplateUuid);
  const enabled = opts?.enabled !== undefined ? baseEnabled && opts.enabled : baseEnabled;

  return useQuery({
    queryKey: companyTemplatesKeys.detail(scopeKey, companyTemplateUuid ?? ""),
    queryFn: () => companyTemplatesApi.getCompanyTemplate(companyTemplateUuid!),
    enabled,
  });
};
