"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// Deep import: see `../api/query-keys`.
import { safetyKeys } from "@/entities/safety/api";
import type { ClaimSettingsUpdate } from "@/shared/api/generated/models";
import {
  settingsSafetyGetClaimSettings,
  settingsSafetySaveClaimSettings,
} from "@/shared/api/generated/settings-—-safety/settings-—-safety";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { claimSettingsKeys } from "../api/query-keys";

/** `GET /settings/safety/claims` — the one selected company's (the page sits behind `RequireSingleCompany`). */
export function useClaimSettings() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);
  return useQuery({
    queryKey: claimSettingsKeys.settings(scopeKey),
    queryFn: () => settingsSafetyGetClaimSettings(),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/**
 * `PUT /settings/safety/claims` with only what changed. On success the read is
 * cached and the claims area refetches (the "Fault not decided" flags follow the
 * days), and so does Driver's share settings, which edits the same
 * `shared_fault_share_percent`. The form handles a failure itself (422 onto the fields, a toast otherwise).
 */
export function useSaveClaimSettings() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationKey: ["safety", "claims", "settings", "save"],
    mutationFn: (body: ClaimSettingsUpdate) => settingsSafetySaveClaimSettings(body),
    onSuccess: (read) => {
      queryClient.setQueryData(claimSettingsKeys.settings(scopeKey), read);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "claims") }),
        // `shared_fault_share_percent` is the same value on Driver's share settings.
        queryClient.invalidateQueries({ queryKey: safetyKeys.damageShareSettings(scopeKey) }),
      ]);
    },
  });
}
