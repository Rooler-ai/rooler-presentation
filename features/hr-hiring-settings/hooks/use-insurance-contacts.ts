"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  hrHiringInsuranceAddInsuranceContact,
  hrHiringInsuranceListInsuranceContacts,
  hrHiringInsuranceRemoveInsuranceContact,
  hrHiringInsuranceRestoreInsuranceContact,
  hrHiringInsuranceUpdateInsuranceContact,
} from "@/shared/api/generated/hr-hiring-insurance/hr-hiring-insurance";
import type { InsuranceContactCreate, InsuranceContactUpdate } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast } from "@/shared/ui";

import { hrHiringSettingsKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/** Contacts are few (an insurer or two); one page covers them. */
const CONTACTS_PAGE_LIMIT = 100;

/** The company's insurer contacts — off without `insurance_contact:read`. */
export const useInsuranceContactsQuery = () => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.INSURANCE_CONTACT_READ);
  return useQuery({
    queryKey: hrHiringSettingsKeys.contacts(scopeKey),
    queryFn: () => hrHiringInsuranceListInsuranceContacts({ limit: CONTACTS_PAGE_LIMIT }),
    select: (page) => page.items ?? [],
    enabled: canRead && Boolean(scopeKey),
  });
};

/**
 * Contacts save immediately (not part of the page form, not versioned). The
 * settings' `summary.insurance_hire_contacts` counts them, so every change
 * refetches the settings too (the page form is not reset while dirty).
 */
const useRefreshContacts = () => {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: hrHiringSettingsKeys.contacts(scopeKey) }),
      queryClient.invalidateQueries({ queryKey: hrHiringSettingsKeys.settingsAll(scopeKey) }),
    ]);
};

export type ContactMutationOptions = {
  /**
   * Errors the caller shows itself (the dialog's 422 field errors) — no toast for
   * those; everything else still toasts via `showApiErrorToast`.
   */
  handlesError?: (error: unknown) => boolean;
};

export const useCreateInsuranceContactMutation = ({
  handlesError,
}: ContactMutationOptions = {}) => {
  const refresh = useRefreshContacts();
  return useMutation({
    mutationKey: ["hr-hiring-settings", "insurance-contacts", "create"],
    mutationFn: (body: InsuranceContactCreate) => hrHiringInsuranceAddInsuranceContact(body),
    onSuccess: () => void refresh().catch(logger.captureException),
    onError: (error) => {
      if (handlesError?.(error)) return;
      showApiErrorToast(error, "Could not add the contact.");
    },
  });
};

export const useUpdateInsuranceContactMutation = ({
  handlesError,
}: ContactMutationOptions = {}) => {
  const refresh = useRefreshContacts();
  return useMutation({
    mutationKey: ["hr-hiring-settings", "insurance-contacts", "update"],
    mutationFn: ({ uuid, body }: { uuid: string; body: InsuranceContactUpdate }) =>
      hrHiringInsuranceUpdateInsuranceContact(uuid, body),
    onSuccess: () => void refresh().catch(logger.captureException),
    onError: (error) => {
      if (handlesError?.(error)) return;
      showApiErrorToast(error, "Could not save the contact.");
    },
  });
};

/** "Remove contact" — soft delete; pair the success toast with an Undo → restore. */
export const useDeleteInsuranceContactMutation = () => {
  const refresh = useRefreshContacts();
  return useMutation({
    mutationKey: ["hr-hiring-settings", "insurance-contacts", "delete"],
    mutationFn: (uuid: string) => hrHiringInsuranceRemoveInsuranceContact(uuid),
    onSuccess: () => void refresh().catch(logger.captureException),
    onError: (error) => showApiErrorToast(error, "Could not remove the contact."),
  });
};

export const useRestoreInsuranceContactMutation = () => {
  const refresh = useRefreshContacts();
  return useMutation({
    mutationKey: ["hr-hiring-settings", "insurance-contacts", "restore"],
    mutationFn: (uuid: string) => hrHiringInsuranceRestoreInsuranceContact(uuid),
    onSuccess: () => void refresh().catch(logger.captureException),
    onError: (error) => showApiErrorToast(error, "Could not restore the contact."),
  });
};
