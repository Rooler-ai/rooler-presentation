"use client";

import { useQuery } from "@tanstack/react-query";

import type { ContactsListParams } from "../model/types";
import { useScopeKey } from "@/shared/tenancy";

import { contactsApi } from "../api/contact";
import { contactKeys } from "../api/query-keys";

export type ContactsListQueryParams = ContactsListParams;

/** Список контактов по `kind` + поиску (комбобоксы, подбор). */
export const useContactsListQuery = (
  params: ContactsListParams | null,
  options?: { enabled?: boolean },
) => {
  const scopeKey = useScopeKey();
  const enabled = Boolean(scopeKey) && Boolean(params) && options?.enabled !== false;

  return useQuery({
    queryKey: params ? contactKeys.list(scopeKey, params) : contactKeys.lists(scopeKey),
    queryFn: () => contactsApi.listContacts(params!),
    enabled,
  });
};
