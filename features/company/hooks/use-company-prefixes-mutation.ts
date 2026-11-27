"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";
import { companyPrefixesApi } from "../api/company-prefixes";
import { companyPrefixesKeys } from "../api/query-keys";
import type { PrefixUpsert } from "@/shared/api/generated/models";
import { requireCompanyUuid } from "../lib/require-company-uuid";

export const usePutCompanyPrefixesMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const companyUuid = useSingleCompanyId();

  return useMutation({
    mutationFn: (data: Omit<PrefixUpsert, "company_uuid">) =>
      companyPrefixesApi.putCompanyPrefixes(requireCompanyUuid(companyUuid), data),
    onSuccess: (updated) => {
      queryClient.setQueryData(companyPrefixesKeys.all(scopeKey), updated);
    },
  });
};
