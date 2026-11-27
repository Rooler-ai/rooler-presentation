"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  aiExternalConnectorGetExternalSettings,
  aiExternalConnectorGetExternalStatus,
  aiExternalConnectorPutExternalSettings,
} from "@/shared/api/generated/ai-external-connector/ai-external-connector";
import type { ExternalSettingsRead, ExternalSettingsUpsert } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast } from "@/shared/ui";

import { externalConnectorKeys } from "../api/query-keys";
import { applySettingsPatch } from "../model/settings";

/** `GET /ai/external/settings` — the organization's connector settings (`ai:external_manage`). */
export function useExternalSettings() {
  const scopeKey = useScopeKey();
  const canManage = useCan(PERMISSIONS.AI_EXTERNAL_MANAGE);
  return useQuery({
    queryKey: externalConnectorKeys.settings(scopeKey),
    queryFn: () => aiExternalConnectorGetExternalSettings(),
    enabled: Boolean(scopeKey) && canManage,
  });
}

/**
 * `PUT /ai/external/settings` with ONLY the field that changed (spec §3.2: every
 * control saves on change, no page Save). Optimistic: the cached read takes the
 * change at once, rolls back on a failure (the backend's `detail` in a toast),
 * and is replaced by the answer — the full settings object — on success.
 * `disabled_areas` always carries the whole new list, never a delta.
 */
export function useUpdateExternalSettings() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const key = externalConnectorKeys.settings(scopeKey);
  return useMutation({
    mutationKey: [...key, "save"],
    mutationFn: (body: ExternalSettingsUpsert) => aiExternalConnectorPutExternalSettings(body),
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<ExternalSettingsRead>(key);
      if (previous) {
        queryClient.setQueryData<ExternalSettingsRead>(key, applySettingsPatch(previous, body));
      }
      return { previous };
    },
    onError: (error, _body, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      // The snapshot predates any other control's save still in flight, so read the
      // server's state back rather than trust the rollback alone.
      void queryClient.invalidateQueries({ queryKey: key });
      showApiErrorToast(error, "Couldn't save the connector settings.");
    },
    onSuccess: (read) => {
      queryClient.setQueryData(key, read);
      // The member card reads the same switch.
      void queryClient.invalidateQueries({ queryKey: externalConnectorKeys.status(scopeKey) });
    },
  });
}

/** `GET /ai/external/status` — whether the connector is on, for the member card (`ai:chat`). */
export function useExternalConnectorStatus() {
  const scopeKey = useScopeKey();
  const canChat = useCan(PERMISSIONS.AI_CHAT);
  return useQuery({
    queryKey: externalConnectorKeys.status(scopeKey),
    queryFn: () => aiExternalConnectorGetExternalStatus(),
    enabled: Boolean(scopeKey) && canChat,
  });
}
