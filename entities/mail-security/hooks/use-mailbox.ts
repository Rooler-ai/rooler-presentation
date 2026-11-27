"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  mailSecurityMailSecurityCreateMailboxEntry,
  mailSecurityMailSecurityDeleteMailboxEntry,
  mailSecurityMailSecurityGetMailboxPolicy,
  mailSecurityMailSecurityListMailboxEntries,
  mailSecurityMailSecurityMailboxListsQueryConfig,
  mailSecurityMailSecurityUpdateMailboxPolicy,
} from "@/shared/api/generated/mail-security/mail-security";
import type {
  MailSecurityListEntryCreate,
  MailSecurityMailboxPolicyUpdate,
  MailSecurityMailSecurityListMailboxEntriesParams,
} from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useOrg } from "@/shared/tenancy";
import { useQueryConfig } from "@/shared/ui/query-filters";

import { MAIL_SECURITY_QUERY_CONFIG_ENTITIES, mailSecurityKeys } from "../api/query-keys";
import { showMailSecurityError } from "../lib/action-errors";
import { MAIL_SECURITY_PAGE_LIMIT, useQuerykitInfiniteList } from "./infinite-list";

type QueryOptions = { enabled?: boolean };

/**
 * `GET /mail-security/mailboxes/{connection_uuid}/policy` — the caller's own
 * mailbox (`personal_integration:read`; another user's mailbox is a 404).
 * `connectionUuid` = the grant uuid from `useEmailGrantsQuery` (`@/entities/email`).
 */
export function useMailboxPolicyQuery(
  connectionUuid: string | null | undefined,
  { enabled = true }: QueryOptions = {},
) {
  const orgUuid = useOrg().uuid;
  const canRead = useCan(PERMISSIONS.PERSONAL_INTEGRATION_READ);
  return useQuery({
    queryKey: mailSecurityKeys.mailboxPolicy(orgUuid, connectionUuid ?? ""),
    queryFn: () => mailSecurityMailSecurityGetMailboxPolicy(connectionUuid!),
    enabled: Boolean(orgUuid) && Boolean(connectionUuid) && canRead && enabled,
  });
}

/**
 * `PUT /mail-security/mailboxes/{connection_uuid}/policy` (`personal_integration:update`).
 * `level_actions` REPLACES the owner's choices when sent (`{}` = back to the
 * org defaults); omitted keeps them. 422 below the org minimum / override off
 * — toasted with the backend's `detail`.
 */
export function useUpdateMailboxPolicyMutation(connectionUuid: string) {
  const orgUuid = useOrg().uuid;
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["mail-security", "mailbox-policy", "update"],
    mutationFn: (body: MailSecurityMailboxPolicyUpdate) =>
      mailSecurityMailSecurityUpdateMailboxPolicy(connectionUuid, body),
    onError: (error) => showMailSecurityError(error, "Couldn't save your mail security settings."),
    onSuccess: (policy) => {
      queryClient.setQueryData(mailSecurityKeys.mailboxPolicy(orgUuid, connectionUuid), policy);
    },
  });
}

export type MailboxListParams = Omit<MailSecurityMailSecurityListMailboxEntriesParams, "page">;

/**
 * `GET /mail-security/mailboxes/{connection_uuid}/lists` — the mailbox's own
 * approve / block entries, querykit (`filters`, `sort`, `search`, `limit`).
 * Returns the infinite query plus `rows` / `total`.
 */
export function useMailboxListEntriesQuery(
  connectionUuid: string | null | undefined,
  params: MailboxListParams = {},
  { enabled = true }: QueryOptions = {},
) {
  const orgUuid = useOrg().uuid;
  const canRead = useCan(PERMISSIONS.PERSONAL_INTEGRATION_READ);
  const queryParams = { ...params, limit: params.limit ?? MAIL_SECURITY_PAGE_LIMIT };
  return useQuerykitInfiniteList({
    queryKey: mailSecurityKeys.mailboxList(orgUuid, connectionUuid ?? "", queryParams),
    fetchPage: (page) =>
      mailSecurityMailSecurityListMailboxEntries(connectionUuid!, { ...queryParams, page }),
    enabled: Boolean(orgUuid) && Boolean(connectionUuid) && canRead && enabled,
  });
}

/** `GET …/mailboxes/{connection_uuid}/lists/query-config` (static; any mailbox's will do). */
export function useMailboxListsQueryConfig(connectionUuid: string | null | undefined) {
  return useQueryConfig(
    MAIL_SECURITY_QUERY_CONFIG_ENTITIES.mailboxLists,
    () => mailSecurityMailSecurityMailboxListsQueryConfig(connectionUuid!),
    { enabled: Boolean(connectionUuid) },
  );
}

/** `POST /mail-security/mailboxes/{connection_uuid}/lists` → 201; 409 duplicate. */
export function useCreateMailboxListEntryMutation(connectionUuid: string) {
  const orgUuid = useOrg().uuid;
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["mail-security", "mailbox-list", "create"],
    mutationFn: (body: MailSecurityListEntryCreate) =>
      mailSecurityMailSecurityCreateMailboxEntry(connectionUuid, body),
    onError: (error) => showMailSecurityError(error, "Couldn't add the entry.", "list-create"),
    onSuccess: () => {
      void queryClient
        .invalidateQueries({ queryKey: mailSecurityKeys.mailboxLists(orgUuid, connectionUuid) })
        .catch(logger.captureException);
    },
  });
}

/** `DELETE /mail-security/mailboxes/{connection_uuid}/lists/{entry_uuid}` → 204. */
export function useDeleteMailboxListEntryMutation(connectionUuid: string) {
  const orgUuid = useOrg().uuid;
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["mail-security", "mailbox-list", "delete"],
    mutationFn: (entryUuid: string) =>
      mailSecurityMailSecurityDeleteMailboxEntry(connectionUuid, entryUuid),
    onError: (error) => showMailSecurityError(error, "Couldn't remove the entry."),
    onSuccess: () => {
      void queryClient
        .invalidateQueries({ queryKey: mailSecurityKeys.mailboxLists(orgUuid, connectionUuid) })
        .catch(logger.captureException);
    },
  });
}
