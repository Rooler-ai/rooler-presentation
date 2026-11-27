"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  hrHiringSettingsGetScreeningAgencies,
  hrHiringSettingsPutScreeningAgencies,
} from "@/shared/api/generated/hr-hiring-settings/hr-hiring-settings";
import type { ScreeningAgenciesUpdate } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast } from "@/shared/ui";

import { hrHiringSettingsKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/**
 * The consumer reporting agencies the background-check disclosure and the MVR
 * authorization name (`GET/PUT …/settings/screening-agencies`; backend:
 * `hiring_settings:read` / `hiring_settings:update`). Company-wide, not per
 * position type and not part of the page form — a change saves immediately.
 */
export const useScreeningAgenciesQuery = () => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_SETTINGS_READ);
  return useQuery({
    queryKey: hrHiringSettingsKeys.screeningAgencies(scopeKey),
    queryFn: () => hrHiringSettingsGetScreeningAgencies(),
    enabled: canRead && Boolean(scopeKey),
  });
};

export const useSaveScreeningAgenciesMutation = () => {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["hr-hiring-settings", "screening-agencies", "save"],
    mutationFn: (body: ScreeningAgenciesUpdate) => hrHiringSettingsPutScreeningAgencies(body),
    onSuccess: (read) =>
      queryClient.setQueryData(hrHiringSettingsKeys.screeningAgencies(scopeKey), read),
    onError: (error) => showApiErrorToast(error, "Could not save the screening agency."),
  });
};
