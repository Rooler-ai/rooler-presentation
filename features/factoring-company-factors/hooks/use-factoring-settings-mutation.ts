"use client";

import { hashKey, useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { factoringSettingsApi } from "../api/factoring-settings";
import { factoringCompanyFactorsKeys } from "../api/query-keys";

/**
 * Set (`defaultFactorUuid`) or clear (`null`) one company's default factor.
 * The response is the new singleton; the factors lists — and the company's
 * settings under other selections — re-read because the default moved.
 */
export const useSaveFactoringSettingsMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({
      companyUuid,
      defaultFactorUuid,
    }: {
      companyUuid: string;
      defaultFactorUuid: string | null;
    }) => factoringSettingsApi.saveFactoringSettings(companyUuid, defaultFactorUuid),
    onSuccess: (updated, { companyUuid }) => {
      const settingsKey = factoringCompanyFactorsKeys.settings(scopeKey, companyUuid);
      queryClient.setQueryData(settingsKey, updated);
      // Every scope, not only this page's: the same company's settings are
      // cached under each selection that includes it (an AR batch under
      // `a,b` / `all`), and every factors list carries `default_for_companies`.
      // The seeded entry is fresh — refetching it would only repeat the answer.
      const seededHash = hashKey(settingsKey);
      void queryClient.invalidateQueries({
        queryKey: factoringCompanyFactorsKeys.root(),
        predicate: (query) => query.queryHash !== seededHash,
      });
    },
  });
};
