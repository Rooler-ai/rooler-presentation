"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  importsCreate,
  importsDelete,
  importsList,
  importsUpdate,
} from "@/shared/api/generated/imports/imports";
import type { ImportEmailRuleCreate, ImportEmailRuleUpdate } from "@/shared/api/generated/models";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import { importsKeys } from "../api/query-keys";

/** Email watch rules — a handful per company, one page covers the selection.
 * Keyed by the scope key: the list spans the selected companies. */
export function useEmailRulesQuery({ enabled }: { enabled?: boolean } = {}) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: importsKeys.emailRules(scopeKey),
    queryFn: () => importsList({ limit: 100, sort: "created_at:desc" }),
    enabled: Boolean(scopeKey) && enabled !== false,
  });
}

const useInvalidateEmailRules = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => void queryClient.invalidateQueries({ queryKey: importsKeys.emailRules(scopeKey) });
};

/**
 * No `onError` here: the form decides — the "choose one company" 422 lands on
 * its Company field (`setCompanyChoiceError`), anything else is a toast.
 */
export function useCreateEmailRuleMutation() {
  const invalidate = useInvalidateEmailRules();
  return useMutation({
    mutationFn: (data: ImportEmailRuleCreate) => importsCreate(data),
    onSuccess: invalidate,
  });
}

export function useUpdateEmailRuleMutation() {
  const invalidate = useInvalidateEmailRules();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: ImportEmailRuleUpdate }) =>
      importsUpdate(uuid, data),
    onSuccess: invalidate,
    onError: (error) => showApiErrorToast(error, "Could not update the rule."),
  });
}

export function useDeleteEmailRuleMutation() {
  const invalidate = useInvalidateEmailRules();
  return useMutation({
    mutationFn: (uuid: string) => importsDelete(uuid),
    onSuccess: invalidate,
    onError: (error) => showApiErrorToast(error, "Could not delete the rule."),
  });
}
