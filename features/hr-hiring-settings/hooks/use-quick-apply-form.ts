"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  hrHiringFormsGetQuickApplyForm,
  hrHiringFormsSaveQuickApplyForm,
} from "@/shared/api/generated/hr-hiring-forms/hr-hiring-forms";
import type { QuickApplyFormSave } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast } from "@/shared/ui";

import { hrHiringSettingsKeys } from "../api/query-keys";

/** The company's Quick apply form (`GET /hr/hiring/forms/quick-apply`) — `hiring_settings:read`. */
export const useQuickApplyFormQuery = () => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_SETTINGS_READ);
  return useQuery({
    queryKey: hrHiringSettingsKeys.quickApplyForm(scopeKey),
    queryFn: () => hrHiringFormsGetQuickApplyForm(),
    enabled: canRead && Boolean(scopeKey),
  });
};

/**
 * Save — `PUT /hr/hiring/forms/quick-apply` with only the changed settings; answers
 * with the whole form, which replaces the cache. `{ handlesError }`: a 422 the section
 * shows on a field or its top line isn't toasted too.
 */
export const useSaveQuickApplyFormMutation = ({
  handlesError,
}: { handlesError?: (error: unknown) => boolean } = {}) => {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["hr-hiring-settings", "quick-apply-form", "save"],
    mutationFn: (body: QuickApplyFormSave) => hrHiringFormsSaveQuickApplyForm(body),
    onSuccess: (saved) => {
      queryClient.setQueryData(hrHiringSettingsKeys.quickApplyForm(scopeKey), saved);
    },
    onError: (error) => {
      if (handlesError?.(error)) return;
      showApiErrorToast(error, "Could not save the Quick apply form.");
    },
  });
};
