"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { ScoreSettingsUpdate } from "@/shared/api/generated/models";
import {
  scoreSettingsGetScoreSettings,
  scoreSettingsPutScoreSettings,
} from "@/shared/api/generated/score-settings/score-settings";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { scoreSettingsKeys } from "../api/query-keys";

/**
 * `GET /scores/settings` — the selected company's score settings: operating
 * weights, the hiring and safety scores per position type and the driver app
 * switches. The route sits behind `RequireSingleCompany`, so the company header
 * names one company and `company_uuid` (needed only with several) is left out, as
 * on the other per-company settings pages. Off without `company_config:read`.
 */
export function useScoreSettingsQuery() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.COMPANY_CONFIG_READ);
  return useQuery({
    queryKey: scoreSettingsKeys.settings(scopeKey),
    queryFn: () => scoreSettingsGetScoreSettings(),
    enabled: canRead && Boolean(scopeKey),
  });
}

/**
 * `PUT /scores/settings` with the changed parts only; the response (the whole
 * settings object) goes straight into the shared cache, so both tabs of the page
 * see it. No `onError`: each form shows a 422 itself and toasts anything else.
 */
export function useSaveScoreSettingsMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["score-settings", "save"],
    mutationFn: (body: ScoreSettingsUpdate) => scoreSettingsPutScoreSettings(body),
    onSuccess: (read) => {
      queryClient.setQueryData(scoreSettingsKeys.settings(scopeKey), read);
    },
  });
}
