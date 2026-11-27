"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  emailAttributesCreateAttribute,
  emailAttributesDeleteAttribute,
  emailAttributesListAttributes,
  emailAttributesUpdateAttribute,
} from "@/shared/api/generated/email-attributes/email-attributes";
import type { EmailAttributeCreate, EmailAttributeRead } from "@/shared/api/generated/models";
import { queryClient } from "@/shared/api/query-client";
import { readScopeKeyFromLocation, useScopeKey } from "@/shared/tenancy";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { emailAttributeKeys } from "../model/query-keys";

/**
 * Email thread attributes — the threads this company tracks, and their unread
 * state.
 *
 * This replaced a persisted Zustand store that mirrored the list to
 * localStorage, where subjects, snippets and the connected address outlived
 * sign-out. Unlike the other chat stores this one has a real write surface,
 * and all of it is preserved: three mutations with their optimistic updates,
 * three realtime handlers, and the live-board merge that folds attributes
 * embedded in board rows into the same list.
 *
 * The cache entry is a snapshot rather than a bare array, because the counts
 * beside the list (`untrackedUnreadCount`, `hasMoreUnreadThreads`) arrive with
 * it and are written together by the live-board merge.
 *
 * The entry is scoped (`emailAttributeKeys.all(scopeKey)`): the threads tracked
 * are the selected companies'. Hooks pass `useScopeKey()`; the imperative
 * readers and writers (realtime, the live-board merge) read the same key from
 * the URL and the cached context with `readScopeKeyFromLocation()`.
 */

export interface EmailAttribute {
  uuid: string;
  nylas_thread_id: string;
  subject: string;
  custom_subject: string;
  display_subject: string;
  snippet: string;
  workflow_status: string;
  created_at: string;
  updated_at: string;
  grant: {
    uuid: string;
    grant_id: string;
    authenticated_email: string;
    provider: string;
  };
  is_unread: boolean;
  unread_count: number;
  load: {
    uuid: string;
    load_number: string;
  } | null;
}

export interface EmailAttributesSnapshot {
  attributes: EmailAttribute[];
  totalCount: number;
  hasMoreUnreadThreads: boolean;
  untrackedUnreadCount: number;
  lastUpdated: string | null;
}

/** Stable identity, so a component reading before the first fetch is not re-rendered. */
const EMPTY: EmailAttributesSnapshot = {
  attributes: [],
  totalCount: 0,
  hasMoreUnreadThreads: false,
  untrackedUnreadCount: 0,
  lastUpdated: null,
};

/**
 * The API row carries more than the list needs and names the grant differently;
 * this is the store's own mapping, unchanged. `is_unread`/`unread_count` start
 * at zero because the list endpoint does not carry them — the realtime feed and
 * the thread sync fill them in.
 */
const toAttribute = (item: EmailAttributeRead): EmailAttribute => ({
  uuid: item.uuid,
  nylas_thread_id: item.nylas_thread_id ?? "",
  subject: item.subject ?? "",
  custom_subject: item.custom_subject ?? "",
  display_subject: item.display_subject,
  snippet: item.snippet ?? "",
  workflow_status: item.workflow_status,
  created_at: item.created_at,
  updated_at: item.updated_at,
  grant: item.user_grant,
  is_unread: false,
  unread_count: 0,
  load: item.load ? { uuid: item.load.uuid, load_number: item.load.load_number ?? "" } : null,
});

const listAttributes = async (): Promise<EmailAttributesSnapshot> => {
  const response = await emailAttributesListAttributes();
  return {
    ...EMPTY,
    attributes: response.items.map(toAttribute),
    totalCount: response.total,
  };
};

/**
 * The fetching hook — the email bootstrap and the notification cards call it.
 * `/email/attributes` needs `email:read`; without it the list is never asked for.
 */
export function useEmailAttributesQuery(enabled = true) {
  const scopeKey = useScopeKey();
  const canReadEmail = useCan(PERMISSIONS.EMAIL_READ);
  return useQuery({
    queryKey: emailAttributeKeys.all(scopeKey),
    queryFn: listAttributes,
    enabled: Boolean(scopeKey) && enabled && canReadEmail,
  });
}

/** Read-only view of the same entry; never starts a request. */
function useCachedSnapshot() {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: emailAttributeKeys.all(scopeKey),
    queryFn: listAttributes,
    enabled: false,
  });
}

export function useEmailAttributesSnapshot(): EmailAttributesSnapshot {
  return useCachedSnapshot().data ?? EMPTY;
}

export function useEmailAttributesList(): EmailAttribute[] {
  return useEmailAttributesSnapshot().attributes;
}

export function useIsEmailAttributesLoading(): boolean {
  return useCachedSnapshot().isFetching;
}

export function useEmailAttributesError(): string | null {
  const { error } = useCachedSnapshot();
  return error ? error.message : null;
}

/** `true` once the list has been loaded at least once — the old `hasReceivedInitialData`. */
export function useHasReceivedEmailAttributes(): boolean {
  return useCachedSnapshot().data !== undefined;
}

export function useEmailAttributesLastFetched(): Date | null {
  const { dataUpdatedAt } = useCachedSnapshot();
  return dataUpdatedAt ? new Date(dataUpdatedAt) : null;
}

/** Snapshot for code outside React. */
export function readEmailAttributes(): EmailAttributesSnapshot {
  return (
    queryClient.getQueryData<EmailAttributesSnapshot>(
      emailAttributeKeys.all(readScopeKeyFromLocation()),
    ) ?? EMPTY
  );
}

/** Write the whole snapshot — the live-board merge and the realtime bulk event. */
export function setEmailAttributes(next: {
  attributes: EmailAttribute[];
  total_count: number;
  has_more_unread_threads: boolean;
  untracked_unread_count: number;
  timestamp: string;
}): void {
  queryClient.setQueryData<EmailAttributesSnapshot>(
    emailAttributeKeys.all(readScopeKeyFromLocation()),
    {
      attributes: next.attributes,
      totalCount: next.total_count,
      hasMoreUnreadThreads: next.has_more_unread_threads,
      untrackedUnreadCount: next.untracked_unread_count,
      lastUpdated: next.timestamp,
    },
  );
}

/** Apply `patch` to the attribute on this thread; a no-op when it is not tracked. */
function patchByThread(
  threadId: string,
  patch: (attribute: EmailAttribute) => EmailAttribute,
): void {
  queryClient.setQueryData<EmailAttributesSnapshot>(
    emailAttributeKeys.all(readScopeKeyFromLocation()),
    (previous) => {
      if (!previous?.attributes.some((a) => a.nylas_thread_id === threadId)) return previous;
      return {
        ...previous,
        attributes: previous.attributes.map((a) => (a.nylas_thread_id === threadId ? patch(a) : a)),
      };
    },
  );
}

/** A message arrived on a tracked thread. */
export function handleNewEmailMessage(threadId: string): void {
  patchByThread(threadId, (a) => ({
    ...a,
    unread_count: a.unread_count + 1,
    is_unread: true,
    updated_at: new Date().toISOString(),
  }));
}

/** The user opened the thread. */
export function markEmailAttributeRead(threadId: string): void {
  patchByThread(threadId, (a) => ({
    ...a,
    unread_count: 0,
    is_unread: false,
    updated_at: new Date().toISOString(),
  }));
}

/** Add one attribute if it is not already listed — the realtime create echo. */
export function addEmailAttribute(attribute: EmailAttribute): void {
  queryClient.setQueryData<EmailAttributesSnapshot>(
    emailAttributeKeys.all(readScopeKeyFromLocation()),
    (previous) => {
      const base = previous ?? EMPTY;
      if (base.attributes.some((a) => a.uuid === attribute.uuid)) return base;
      return {
        ...base,
        attributes: [...base.attributes, attribute],
        totalCount: base.attributes.length + 1,
      };
    },
  );
}

export function useCreateEmailAttribute() {
  return useMutation({
    mutationFn: async (data: EmailAttributeCreate) => {
      const created = toAttribute(await emailAttributesCreateAttribute(data));
      // The load the request just associated must be on the cached row even if
      // the create response omits the summary — the live-board Send button
      // looks the attribute up by `load.uuid` and would stay disabled.
      if (!created.load && data.load_uuid) {
        created.load = { uuid: data.load_uuid, load_number: "" };
      }
      return created;
    },
    // Added straight away rather than waiting for the realtime echo, as the
    // store did — the row the user just tracked has to appear on this click.
    onSuccess: (created) => addEmailAttribute(created),
  });
}

/**
 * Attach an ALREADY TRACKED thread to a load — `PATCH` with `load_uuid`.
 * The create path covers new threads; without this one, picking a tracked
 * thread from a load's email panel silently associated nothing, and the
 * live-board Send button stayed inactive for that load.
 */
export function useAssociateEmailAttributeWithLoad() {
  const qc = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: async ({ uuid, loadUuid }: { uuid: string; loadUuid: string }) =>
      toAttribute(await emailAttributesUpdateAttribute(uuid, { load_uuid: loadUuid })),
    onMutate: async ({ uuid, loadUuid }) => {
      await qc.cancelQueries({ queryKey: emailAttributeKeys.all(scopeKey) });
      const previous = qc.getQueryData<EmailAttributesSnapshot>(emailAttributeKeys.all(scopeKey));
      qc.setQueryData<EmailAttributesSnapshot>(emailAttributeKeys.all(scopeKey), (current) =>
        current
          ? {
              ...current,
              attributes: current.attributes.map((a) =>
                a.uuid === uuid ? { ...a, load: { uuid: loadUuid, load_number: "" } } : a,
              ),
            }
          : current,
      );
      return { previous };
    },
    // The response names the load properly (`load_number`); keep local unread
    // state, as the update endpoint does not carry it.
    onSuccess: (updated, { loadUuid }) => {
      qc.setQueryData<EmailAttributesSnapshot>(emailAttributeKeys.all(scopeKey), (current) =>
        current
          ? {
              ...current,
              attributes: current.attributes.map((a) =>
                a.uuid === updated.uuid
                  ? {
                      ...updated,
                      load: updated.load ?? { uuid: loadUuid, load_number: "" },
                      is_unread: a.is_unread,
                      unread_count: a.unread_count,
                    }
                  : a,
              ),
            }
          : current,
      );
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        qc.setQueryData(emailAttributeKeys.all(scopeKey), context.previous);
      }
    },
  });
}

export function useDeleteEmailAttribute() {
  const qc = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (uuid: string) => emailAttributesDeleteAttribute(uuid),
    onMutate: async (uuid) => {
      await qc.cancelQueries({ queryKey: emailAttributeKeys.all(scopeKey) });
      const previous = qc.getQueryData<EmailAttributesSnapshot>(emailAttributeKeys.all(scopeKey));
      qc.setQueryData<EmailAttributesSnapshot>(emailAttributeKeys.all(scopeKey), (current) =>
        current
          ? {
              ...current,
              attributes: current.attributes.filter((a) => a.uuid !== uuid),
              totalCount: Math.max(0, current.attributes.length - 1),
            }
          : current,
      );
      return { previous };
    },
    onError: (_error, _uuid, context) => {
      if (context?.previous) {
        qc.setQueryData(emailAttributeKeys.all(scopeKey), context.previous);
      }
    },
  });
}

export function useUpdateEmailAttribute() {
  const qc = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ uuid, custom_subject }: { uuid: string; custom_subject: string }) =>
      emailAttributesUpdateAttribute(uuid, { custom_subject }),
    onMutate: async ({ uuid, custom_subject }) => {
      await qc.cancelQueries({ queryKey: emailAttributeKeys.all(scopeKey) });
      const previous = qc.getQueryData<EmailAttributesSnapshot>(emailAttributeKeys.all(scopeKey));
      qc.setQueryData<EmailAttributesSnapshot>(emailAttributeKeys.all(scopeKey), (current) =>
        current
          ? {
              ...current,
              attributes: current.attributes.map((a) =>
                a.uuid === uuid
                  ? {
                      ...a,
                      custom_subject,
                      display_subject: custom_subject || a.subject,
                    }
                  : a,
              ),
            }
          : current,
      );
      return { previous };
    },
    // The server decides the final `display_subject`; local unread state is
    // kept, since the update endpoint does not carry it.
    onSuccess: (response) => {
      qc.setQueryData<EmailAttributesSnapshot>(emailAttributeKeys.all(scopeKey), (current) =>
        current
          ? {
              ...current,
              attributes: current.attributes.map((a) =>
                a.uuid === response.uuid
                  ? {
                      ...toAttribute(response),
                      is_unread: a.is_unread,
                      unread_count: a.unread_count,
                    }
                  : a,
              ),
            }
          : current,
      );
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        qc.setQueryData(emailAttributeKeys.all(scopeKey), context.previous);
      }
    },
  });
}
