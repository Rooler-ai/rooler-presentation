"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// Deep import: see `../api/query-keys`.
import { safetyKeys } from "@/entities/safety/api";
import type { PaySettingsUpdate } from "@/shared/api/generated/models";
import {
  settingsSafetyGetPayDecisionSettings,
  settingsSafetySavePayDecisionSettings,
} from "@/shared/api/generated/settings-—-safety/settings-—-safety";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { payDecisionSettingsKeys } from "../api/query-keys";

/** `GET /settings/safety/pay-decisions` — the one selected company's (the page sits behind `RequireSingleCompany`). */
export function usePayDecisionSettings() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.PAY_DECISION_READ);
  return useQuery({
    queryKey: payDecisionSettingsKeys.settings(scopeKey),
    queryFn: () => settingsSafetyGetPayDecisionSettings(),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/**
 * `PUT /settings/safety/pay-decisions` with only what changed. On success the
 * read is cached and the pay-decisions queue refetches (due dates, the
 * minimum-wage checks and the financial types it writes with all follow the
 * settings). The form handles a failure itself (422 onto the fields, a toast
 * otherwise).
 */
export function useSavePayDecisionSettings() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationKey: ["safety", "pay_decisions", "settings", "save"],
    mutationFn: (body: PaySettingsUpdate) => settingsSafetySavePayDecisionSettings(body),
    onSuccess: (read) => {
      queryClient.setQueryData(payDecisionSettingsKeys.settings(scopeKey), read);
      return queryClient.invalidateQueries({
        queryKey: safetyKeys.area(scopeKey, "pay_decisions"),
      });
    },
  });
}
