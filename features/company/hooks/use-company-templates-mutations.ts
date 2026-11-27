import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { companyTemplatesApi } from "../api/company-templates";
import { companyTemplatesKeys } from "../api/query-keys";
import type {
  CompanyTemplateCreate,
  CompanyTemplateListResponse,
  CompanyTemplateUpdate,
} from "@/shared/api/generated/models";

export const useCreateCompanyTemplateMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: CompanyTemplateCreate) => companyTemplatesApi.createCompanyTemplate(data),
    onSuccess: (res) => {
      queryClient.setQueryData(
        companyTemplatesKeys.detail(scopeKey, res.company_template.uuid),
        res.company_template,
      );
      void queryClient.invalidateQueries({ queryKey: companyTemplatesKeys.all(scopeKey) });
    },
  });
};

export const useUpdateCompanyTemplateMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({
      companyTemplateUuid,
      data,
    }: {
      companyTemplateUuid: string;
      data: CompanyTemplateUpdate;
    }) => companyTemplatesApi.updateCompanyTemplate(companyTemplateUuid, data),
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(
        companyTemplatesKeys.detail(scopeKey, variables.companyTemplateUuid),
        updated,
      );

      // Update any cached lists in-place to avoid UI "jumps" / refetch flashes.
      queryClient.setQueriesData(
        { queryKey: companyTemplatesKeys.lists(scopeKey) },
        (prev: CompanyTemplateListResponse | undefined) => {
          if (!prev) return prev;
          return {
            ...prev,
            company_templates: prev.company_templates.map((row) =>
              row.uuid === updated.uuid ? updated : row,
            ),
          };
        },
      );
    },
  });
};
