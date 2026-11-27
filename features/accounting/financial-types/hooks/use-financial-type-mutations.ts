"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  accountingFinancialTypesCreate,
  accountingFinancialTypesDelete,
  accountingFinancialTypesUpdate,
} from "@/shared/api/generated/accounting-financial-types/accounting-financial-types";
import type { FinancialTypeCreate, FinancialTypeUpdate } from "@/shared/api/generated/models";

import { financialTypeKeys } from "../api/query-keys";

const useInvalidateFinancialTypes = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => void queryClient.invalidateQueries({ queryKey: financialTypeKeys.all(scopeKey) });
};

export const useCreateFinancialTypeMutation = () => {
  const invalidate = useInvalidateFinancialTypes();
  return useMutation({
    mutationFn: (data: FinancialTypeCreate) => accountingFinancialTypesCreate(data),
    onSuccess: invalidate,
  });
};

export const useUpdateFinancialTypeMutation = () => {
  const invalidate = useInvalidateFinancialTypes();
  return useMutation({
    mutationFn: ({ typeUuid, data }: { typeUuid: string; data: FinancialTypeUpdate }) =>
      accountingFinancialTypesUpdate(typeUuid, data),
    onSuccess: invalidate,
  });
};

export const useDeleteFinancialTypeMutation = () => {
  const invalidate = useInvalidateFinancialTypes();
  return useMutation({
    mutationFn: (typeUuid: string) => accountingFinancialTypesDelete(typeUuid),
    onSuccess: invalidate,
  });
};
