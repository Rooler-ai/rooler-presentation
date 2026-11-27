"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type {
  OrgContactCreate,
  OrgContactUpdate,
  PersonContactCreate,
  PersonContactUpdate,
} from "@/shared/api/generated/models";

import { contactsApi } from "../api/requests";
import { contactKeys } from "../api/query-keys";

/** POST `/api/v1/core/contacts` — create a person or org contact. */
export function useCreateContactMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: PersonContactCreate | OrgContactCreate) => contactsApi.create(data),
    onSuccess: () => {
      // Refresh every cached contacts list (both person + org tabs).
      void queryClient.invalidateQueries({ queryKey: contactKeys.all(scopeKey) });
    },
  });
}

/** PATCH `/api/v1/core/contacts/{uuid}` — update a person or org contact. */
export function useUpdateContactMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: PersonContactUpdate | OrgContactUpdate }) =>
      contactsApi.update(uuid, data),
    onSuccess: (updated, { uuid }) => {
      queryClient.setQueryData(contactKeys.detail(scopeKey, uuid), updated);
      void queryClient.invalidateQueries({ queryKey: contactKeys.all(scopeKey) });
    },
  });
}

/** DELETE `/api/v1/core/contacts/{uuid}` — soft-delete a contact. */
export function useDeleteContactMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (uuid: string) => contactsApi.remove(uuid),
    onSuccess: (_res, uuid) => {
      queryClient.removeQueries({ queryKey: contactKeys.detail(scopeKey, uuid) });
      void queryClient.invalidateQueries({ queryKey: contactKeys.all(scopeKey) });
    },
  });
}
