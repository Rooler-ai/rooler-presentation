import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { templateCatalogApi, type TemplateCatalogListParams } from "../api/template-catalog";
import { templateCatalogKeys } from "../api/query-keys";

export type TemplateCatalogQueryParams = TemplateCatalogListParams;

export type UseTemplateCatalogItemQueryOptions = {
  enabled?: boolean;
};

export const useTemplateCatalogQuery = (params: TemplateCatalogQueryParams = {}) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: templateCatalogKeys.list(scopeKey, params),
    queryFn: () => templateCatalogApi.listTemplateCatalog(params),
    enabled: Boolean(scopeKey),
  });
};

export const useTemplateCatalogItemQuery = (
  templateUuid: string | null,
  opts?: UseTemplateCatalogItemQueryOptions,
) => {
  const scopeKey = useScopeKey();
  const baseEnabled = Boolean(scopeKey) && Boolean(templateUuid);
  const enabled = opts?.enabled !== undefined ? baseEnabled && opts.enabled : baseEnabled;

  return useQuery({
    queryKey: templateCatalogKeys.detail(scopeKey, templateUuid ?? ""),
    queryFn: () => templateCatalogApi.getTemplateCatalogItem(templateUuid!),
    enabled,
  });
};
