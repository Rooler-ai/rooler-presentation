"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";
import { companyConfigurationsRoutingPutRoutingConfig } from "@/shared/api/generated/company-configurations-routing/company-configurations-routing";
import type { RoutingConfigUpsert } from "@/shared/api/generated/models";
import { companyRoutingConfigKeys } from "../api/query-keys";
import { requireCompanyUuid } from "../lib/require-company-uuid";

/**
 * `PUT` the company's routing configuration — an upsert: only the keys in the
 * body are written. Returns the full updated record. The body names the
 * company the section's guard resolved.
 */
export const useSaveRoutingConfigMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const companyUuid = useSingleCompanyId();

  return useMutation({
    mutationFn: (data: Omit<RoutingConfigUpsert, "company_uuid">) =>
      companyConfigurationsRoutingPutRoutingConfig({
        ...data,
        company_uuid: requireCompanyUuid(companyUuid),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(companyRoutingConfigKeys.all(scopeKey), updated);
    },
  });
};
