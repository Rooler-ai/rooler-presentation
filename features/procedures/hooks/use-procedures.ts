"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { proceduresApi } from "../api/requests";
import { proceduresKeys } from "../api/query-keys";
import type { ProcedureCreate, ProcedureUpdate } from "../model/types";

export function useProceduresQuery(categoryUuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: proceduresKeys.procedures(scopeKey, categoryUuid),
    queryFn: () => proceduresApi.listProcedures(categoryUuid),
    enabled: categoryUuid !== null,
  });
}

/** All procedures across categories — for the grouped catalog view. */
export function useAllProceduresQuery() {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: proceduresKeys.procedures(scopeKey, null),
    queryFn: () => proceduresApi.listProcedures(null),
  });
}

export function useCreateProcedureMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: ProcedureCreate) => proceduresApi.createProcedure(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: proceduresKeys.all(scopeKey) });
    },
  });
}

export function useUpdateProcedureMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: ProcedureUpdate }) =>
      proceduresApi.updateProcedure(uuid, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: proceduresKeys.all(scopeKey) });
    },
  });
}

export function useDeleteProcedureMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (uuid: string) => proceduresApi.deleteProcedure(uuid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: proceduresKeys.all(scopeKey) });
    },
  });
}
