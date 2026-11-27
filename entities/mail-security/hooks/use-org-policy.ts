"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  mailSecurityMailSecurityCreateOrgEntry,
  mailSecurityMailSecurityDeleteOrgEntry,
  mailSecurityMailSecurityGetOrgPolicy,
  mailSecurityMailSecurityListOrgEntries,
  mailSecurityMailSecurityOrgListsQueryConfig,
  mailSecurityMailSecurityReplaceOrgPolicy,
  mailSecurityMailSecuritySeedPartnerEntries,
} from "@/shared/api/generated/mail-security/mail-security";
import type {
  MailSecurityListEntryCreate,
  MailSecurityMailSecurityListOrgEntriesParams,
} from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useOrg } from "@/shared/tenancy";
import { useQueryConfig } from "@/shared/ui/query-filters";

import { MAIL_SECURITY_QUERY_CONFIG_ENTITIES, mailSecurityKeys } from "../api/query-keys";
import { showMailSecurityError } from "../lib/action-errors";
import type { MailSecurityOrgPolicyWrite } from "../model/policy";
import { MAIL_SECURITY_PAGE_LIMIT, useQuerykitInfiniteList } from "./infinite-list";

type QueryOptions = { enabled?: boolean };

/**
 * `GET /mail-security/policy` — the organization's policy (`mail_security:read`
 * or `:manage`; a plain user gets a 403, so the hook stays off without read).
 * Build the PUT body (`scan_mode` included) with `toOrgPolicyUpdate(policy)`.
 */
export function useOrgPolicyQuery({ enabled = true }: QueryOptions = {}) {
  const orgUuid = useOrg().uuid;
  const canRead = useCan(PERMISSIONS.MAIL_SECURITY_READ);
  return useQuery({
    queryKey: mailSecurityKeys.orgPolicy(orgUuid),
    queryFn: () => mailSecurityMailSecurityGetOrgPolicy(),
    enabled: Boolean(orgUuid) && canRead && enabled,
  });
}

/**
 * `PUT /mail-security/policy` (`mail_security:manage`) — replaces the policy.
 * `scan_mode` is the Off / Trial / On switch (applies to the next incoming
 * email). 422 when a `min` is stricter than its `default` or `scan_mode` is unknown. Refreshes every mailbox
 * policy (their defaults / minimums come from here).
 */
export function useUpdateOrgPolicyMutation() {
  const orgUuid = useOrg().uuid;
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["mail-security", "org-policy", "update"],
    mutationFn: (body: MailSecurityOrgPolicyWrite) =>
      mailSecurityMailSecurityReplaceOrgPolicy(body),
    onError: (error) => showMailSecurityError(error, "Couldn't save the mail security policy."),
    onSuccess: (policy) => {
      queryClient.setQueryData(mailSecurityKeys.orgPolicy(orgUuid), policy);
      void queryClient
        .invalidateQueries({ queryKey: mailSecurityKeys.mailboxes(orgUuid) })
        .catch(logger.captureException);
    },
  });
}

export type OrgListParams = Omit<MailSecurityMailSecurityListOrgEntriesParams, "page">;

/**
 * `GET /mail-security/lists` — the organization's approve / block entries
 * (`mail_security:read`), querykit (`filters`, `sort`, `search`, `limit`;
 * filterable `list`, `match`, `source`, `value`, `created_at`, `expires_at`).
 * Returns the infinite query plus `rows` / `total`.
 */
export function useOrgListEntriesQuery(
  params: OrgListParams = {},
  { enabled = true }: QueryOptions = {},
) {
  const orgUuid = useOrg().uuid;
  const canRead = useCan(PERMISSIONS.MAIL_SECURITY_READ);
  const queryParams = { ...params, limit: params.limit ?? MAIL_SECURITY_PAGE_LIMIT };
  return useQuerykitInfiniteList({
    queryKey: mailSecurityKeys.orgList(orgUuid, queryParams),
    fetchPage: (page) => mailSecurityMailSecurityListOrgEntries({ ...queryParams, page }),
    enabled: Boolean(orgUuid) && canRead && enabled,
  });
}

/** `GET /mail-security/lists/query-config`. */
export function useOrgListsQueryConfig({ enabled = true }: QueryOptions = {}) {
  const canRead = useCan(PERMISSIONS.MAIL_SECURITY_READ);
  return useQueryConfig(
    MAIL_SECURITY_QUERY_CONFIG_ENTITIES.orgLists,
    () => mailSecurityMailSecurityOrgListsQueryConfig(),
    { enabled: canRead && enabled },
  );
}

/** `POST /mail-security/lists` (`mail_security:manage`) → 201; 409 duplicate. */
export function useCreateOrgListEntryMutation() {
  const orgUuid = useOrg().uuid;
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["mail-security", "org-list", "create"],
    mutationFn: (body: MailSecurityListEntryCreate) => mailSecurityMailSecurityCreateOrgEntry(body),
    onError: (error) => showMailSecurityError(error, "Couldn't add the entry.", "list-create"),
    onSuccess: () => {
      void queryClient
        .invalidateQueries({ queryKey: mailSecurityKeys.orgLists(orgUuid) })
        .catch(logger.captureException);
    },
  });
}

/**
 * `DELETE /mail-security/lists/{entry_uuid}` (`mail_security:manage`) → 204;
 * 409 for a `source: "partner_seed"` entry (remove the broker / vendor instead).
 */
export function useDeleteOrgListEntryMutation() {
  const orgUuid = useOrg().uuid;
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["mail-security", "org-list", "delete"],
    mutationFn: (entryUuid: string) => mailSecurityMailSecurityDeleteOrgEntry(entryUuid),
    onError: (error) =>
      showMailSecurityError(error, "Couldn't remove the entry.", "org-list-delete"),
    onSuccess: () => {
      void queryClient
        .invalidateQueries({ queryKey: mailSecurityKeys.orgLists(orgUuid) })
        .catch(logger.captureException);
    },
  });
}

/**
 * `POST /mail-security/lists/seed-partners` (`mail_security:manage`) →
 * `{ inserted, deleted, total }` — "Trust my brokers, vendors and contacts".
 */
export function useSeedPartnerEntriesMutation() {
  const orgUuid = useOrg().uuid;
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["mail-security", "org-list", "seed-partners"],
    mutationFn: () => mailSecurityMailSecuritySeedPartnerEntries(),
    onError: (error) => showMailSecurityError(error, "Couldn't update the trusted partners."),
    onSuccess: () => {
      void queryClient
        .invalidateQueries({ queryKey: mailSecurityKeys.orgLists(orgUuid) })
        .catch(logger.captureException);
    },
  });
}
