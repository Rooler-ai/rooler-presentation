"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  hrHiringSettingsGetHiringPipeline,
  hrHiringSettingsPreviewConsentEmail,
  hrHiringSettingsSaveHiringPipeline,
} from "@/shared/api/generated/hr-hiring-settings/hr-hiring-settings";
import type {
  ConsentEmailPreviewRequest,
  PipelineSettingsRead,
  PipelineSettingsSave,
} from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast } from "@/shared/ui";

import { hrHiringSettingsKeys } from "../api/query-keys";
import type { HiringPositionType } from "../model/types";
import { useScopeKey } from "@/shared/tenancy";

/** `GET …/hiring-pipeline?position_type=` — off without `hiring_settings:read`. */
export const useHiringSettingsQuery = (positionType: HiringPositionType) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_SETTINGS_READ);
  return useQuery({
    queryKey: hrHiringSettingsKeys.settings(scopeKey, positionType),
    queryFn: () => hrHiringSettingsGetHiringPipeline({ position_type: positionType }),
    enabled: canRead && Boolean(scopeKey),
  });
};

/**
 * "Save changes" — `PUT …/hiring-pipeline`. The response is the new current
 * settings, written straight into the cache. No `onError`: the page reads the
 * 422 (field errors) / 409 (stale version) itself and toasts anything else.
 */
export const useSaveHiringSettingsMutation = (positionType: HiringPositionType) => {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["hr-hiring-settings", "pipeline", "save"],
    mutationFn: (body: PipelineSettingsSave) =>
      hrHiringSettingsSaveHiringPipeline(body, { position_type: positionType }),
    onSuccess: (read: PipelineSettingsRead) => {
      queryClient.setQueryData(hrHiringSettingsKeys.settings(scopeKey, positionType), read);
    },
  });
};

/** Live consent-email preview with the unsaved message (`message` left out = the saved one). */
export const useConsentEmailPreviewMutation = (positionType: HiringPositionType) =>
  useMutation({
    mutationKey: ["hr-hiring-settings", "consent-email", "preview"],
    mutationFn: (body: ConsentEmailPreviewRequest) =>
      hrHiringSettingsPreviewConsentEmail(body, { position_type: positionType }),
    onError: (error) => showApiErrorToast(error, "Could not load the email preview."),
  });
