"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CreateLoadAutoRequest, CreateLoadRequest } from "@/features/loads/model/types";
import { useScopeKey, useSingleCompanyId, withCompanyUuid } from "@/shared/tenancy";
import { showComplianceWarnings } from "@/shared/ui";

import { loadsApi } from "../api/loads";
import { loadsKeys } from "../api/query-keys";

/**
 * `companyUuid` is the form's company (`CompanyField`): sent only when it is
 * not the page's one company — the backend defaults to that one and needs it
 * under several (422 `needs_one_company` otherwise).
 */
export const useCreateLoadMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const singleCompanyId = useSingleCompanyId();

  return useMutation({
    mutationFn: (args: { request: CreateLoadRequest; files?: File[]; companyUuid?: string }) =>
      loadsApi.createLoad(
        withCompanyUuid(args.request, args.companyUuid, singleCompanyId),
        args.files,
      ),
    // Dispatch guard, enforcement off: the load is saved, the toast says who'd be blocked.
    onSuccess: (created) => void showComplianceWarnings(created),
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: loadsKeys.all(scopeKey),
      });
    },
  });
};

/** Same company rule as `useCreateLoadMutation`. */
export const useCreateLoadAutoMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const singleCompanyId = useSingleCompanyId();

  return useMutation({
    mutationFn: (args: { request: CreateLoadAutoRequest; files: File[]; companyUuid?: string }) =>
      loadsApi.createLoadAuto(
        withCompanyUuid(args.request, args.companyUuid, singleCompanyId),
        args.files,
      ),
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: loadsKeys.all(scopeKey),
      });
    },
  });
};
