"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { proceduresApi } from "../api/requests";
import { proceduresKeys } from "../api/query-keys";
import type { ProcedureCategoryCreate, ProcedureCategoryUpdate } from "../model/types";

export function useProcedureCategoriesQuery() {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: proceduresKeys.categories(scopeKey),
    queryFn: () => proceduresApi.listCategories(),
  });
}

export function useCreateProcedureCategoryMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: ProcedureCategoryCreate) => proceduresApi.createCategory(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: proceduresKeys.categories(scopeKey) });
    },
  });
}

export function useUpdateProcedureCategoryMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: ProcedureCategoryUpdate }) =>
      proceduresApi.updateCategory(uuid, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: proceduresKeys.categories(scopeKey) });
    },
  });
}

export function useDeleteProcedureCategoryMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (uuid: string) => proceduresApi.deleteCategory(uuid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: proceduresKeys.all(scopeKey) });
    },
  });
}
