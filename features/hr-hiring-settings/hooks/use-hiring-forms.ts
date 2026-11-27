"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  hrHiringSettingsGetApplicationForm,
  hrHiringSettingsListConsentTemplates,
  hrHiringSettingsPublishConsentTemplate,
} from "@/shared/api/generated/hr-hiring-settings/hr-hiring-settings";
import type { ConsentTemplatePublish } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast } from "@/shared/ui";

import { hrHiringSettingsKeys } from "../api/query-keys";
import { asFormDefinition, sortConsentTemplates } from "../lib/hiring-forms";
import { useScopeKey } from "@/shared/tenancy";

/** The company's consent documents (current versions, packet order) — `hiring_settings:read`. */
export const useConsentTemplatesQuery = () => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_SETTINGS_READ);
  return useQuery({
    queryKey: hrHiringSettingsKeys.consentTemplates(scopeKey),
    queryFn: () => hrHiringSettingsListConsentTemplates(),
    select: sortConsentTemplates,
    enabled: canRead && Boolean(scopeKey),
  });
};

/**
 * "Publish" — `PUT …/consent-templates/{doc_key}` saves the next version; packets already
 * sent keep theirs. Takes `{ handlesError }` like the contact dialog: a 422 the editor
 * shows on its root line isn't toasted twice.
 */
export const usePublishConsentTemplateMutation = ({
  handlesError,
}: { handlesError?: (error: unknown) => boolean } = {}) => {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["hr-hiring-settings", "consent-templates", "publish"],
    mutationFn: ({ docKey, body }: { docKey: string; body: ConsentTemplatePublish }) =>
      hrHiringSettingsPublishConsentTemplate(docKey, body),
    onSuccess: () => {
      void queryClient
        .invalidateQueries({ queryKey: hrHiringSettingsKeys.consentTemplates(scopeKey) })
        .catch(logger.captureException);
      // Quick apply shows the sms / privacy documents' title and version.
      void queryClient
        .invalidateQueries({ queryKey: hrHiringSettingsKeys.quickApplyForm(scopeKey) })
        .catch(logger.captureException);
    },
    onError: (error) => {
      if (handlesError?.(error)) return;
      showApiErrorToast(error, "Could not publish the document.");
    },
  });
};

/** The 16-page application definition (read-only preview) — `hiring_settings:read`. */
export const useApplicationFormQuery = () => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_SETTINGS_READ);
  return useQuery({
    queryKey: hrHiringSettingsKeys.applicationForm(scopeKey),
    queryFn: () => hrHiringSettingsGetApplicationForm(),
    select: asFormDefinition,
    // A static definition: it only changes with a deploy.
    staleTime: 60 * 60 * 1000,
    enabled: canRead && Boolean(scopeKey),
  });
};
