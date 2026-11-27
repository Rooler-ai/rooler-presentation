"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  hrHiringSettingsGetCompanyHiringSettings,
  hrHiringSettingsSaveCompanyHiringSettings,
} from "@/shared/api/generated/hr-hiring-settings/hr-hiring-settings";
import type {
  CompanyHiringSettings,
  CompanyHiringSettingsSave,
} from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { hrHiringSettingsKeys } from "../api/query-keys";

/** `GET /hr/hiring/settings/company` — off without `hiring_settings:read`. */
export const useCompanyHiringSettingsQuery = () => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_SETTINGS_READ);
  return useQuery({
    queryKey: hrHiringSettingsKeys.company(scopeKey),
    queryFn: () => hrHiringSettingsGetCompanyHiringSettings(),
    enabled: canRead && Boolean(scopeKey),
  });
};

/**
 * `PUT /hr/hiring/settings/company` with only the changed fields (the backend
 * merges the stored ones). The response goes straight into the cache. No
 * `onError`: the card puts a 422 on its fields and toasts anything else.
 */
export const useSaveCompanyHiringSettingsMutation = () => {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["hr-hiring-settings", "company", "save"],
    mutationFn: (body: CompanyHiringSettingsSave) =>
      hrHiringSettingsSaveCompanyHiringSettings(body),
    onSuccess: (read: CompanyHiringSettings) => {
      queryClient.setQueryData(hrHiringSettingsKeys.company(scopeKey), read);
    },
  });
};
