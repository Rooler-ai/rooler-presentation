"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";
import { companyPayableMethodsApi } from "../api/company-payable-methods";
import { companyPayableMethodsKeys } from "../api/query-keys";
import type { PayableMethod, PayableMethodsUpsert } from "@/shared/api/generated/models";
import { requireCompanyUuid } from "../lib/require-company-uuid";

export const usePutPayableMethodMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const companyUuid = useSingleCompanyId();

  return useMutation({
    mutationFn: ({
      method,
      data,
    }: {
      method: PayableMethod;
      data: Omit<PayableMethodsUpsert, "company_uuid">;
    }) => companyPayableMethodsApi.putPayableMethod(requireCompanyUuid(companyUuid), method, data),
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(
        companyPayableMethodsKeys.detail(scopeKey, variables.method),
        updated,
      );
      void queryClient.invalidateQueries({
        queryKey: companyPayableMethodsKeys.all(scopeKey),
      });
    },
  });
};

export const useDeletePayableMethodMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const companyUuid = useSingleCompanyId();

  return useMutation({
    mutationFn: (method: PayableMethod) =>
      companyPayableMethodsApi.deletePayableMethod(requireCompanyUuid(companyUuid), method),
    onSuccess: (_void, method) => {
      queryClient.removeQueries({
        queryKey: companyPayableMethodsKeys.detail(scopeKey, method),
      });
      void queryClient.invalidateQueries({
        queryKey: companyPayableMethodsKeys.all(scopeKey),
      });
    },
  });
};
