"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { OrgContactCreate, PersonContactCreate } from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";

import { contactsApi } from "../api/contact";
import { contactKeys } from "../api/query-keys";

export type CreateContactRequest = PersonContactCreate | OrgContactCreate;

export const useCreateContactMutation = () => {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateContactRequest) => contactsApi.createContact(data),
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: contactKeys.lists(scopeKey) });
    },
  });
};
