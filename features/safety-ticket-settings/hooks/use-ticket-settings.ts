"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { CitationSettingsUpdate } from "@/shared/api/generated/models";
import {
  settingsSafetyGetCitationSettings,
  settingsSafetySaveCitationSettings,
} from "@/shared/api/generated/settings-—-safety/settings-—-safety";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { ticketSettingsKeys } from "../api/query-keys";

/** `GET /settings/safety/citations` — the one selected company's (the page sits behind `RequireSingleCompany`). */
export function useTicketSettings() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CITATION_READ);
  return useQuery({
    queryKey: ticketSettingsKeys.settings(scopeKey),
    queryFn: () => settingsSafetyGetCitationSettings(),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/**
 * `PUT /settings/safety/citations` with only what changed; the answer replaces
 * the cached read. The form handles a failure itself (422 onto the form, a
 * toast otherwise).
 */
export function useSaveTicketSettings() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationKey: ["safety", "citations", "settings", "save"],
    mutationFn: (body: CitationSettingsUpdate) => settingsSafetySaveCitationSettings(body),
    onSuccess: (read) => {
      queryClient.setQueryData(ticketSettingsKeys.settings(scopeKey), read);
    },
  });
}
