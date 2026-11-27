"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// Deep import: see `../api/query-keys`.
import { safetyKeys } from "@/entities/safety/api";
import type { DamageShareUpdate } from "@/shared/api/generated/models";
import {
  settingsSafetyGetDamageShareSettings,
  settingsSafetySaveDamageShareSettings,
} from "@/shared/api/generated/settings-—-safety/settings-—-safety";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { driverShareSettingsKeys } from "../api/query-keys";

/** `GET /settings/safety/damage-share` — the one selected company's (the page sits behind `RequireSingleCompany`). */
export function useDriverShareSettings() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.PAY_DECISION_READ);
  return useQuery({
    queryKey: driverShareSettingsKeys.settings(scopeKey),
    queryFn: () => settingsSafetyGetDamageShareSettings(),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/**
 * `PUT /settings/safety/damage-share` with only what changed. On success the
 * read is cached and every pay-decisions query refetches (open driver-share
 * decisions follow the new rules on their own sweep), and so does Claim
 * settings, which edits the same `shared_fault_share_percent`. The form handles a
 * failure itself (422 → the server's sentence, a toast otherwise).
 */
export function useSaveDriverShareSettings() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationKey: ["safety", "pay-decisions", "damage-share-settings", "save"],
    mutationFn: (body: DamageShareUpdate) => settingsSafetySaveDamageShareSettings(body),
    onSuccess: (read) => {
      queryClient.setQueryData(driverShareSettingsKeys.settings(scopeKey), read);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "pay_decisions") }),
        // `shared_fault_share_percent` is the same value on Claim settings.
        queryClient.invalidateQueries({ queryKey: safetyKeys.claimSettings(scopeKey) }),
      ]);
    },
  });
}
