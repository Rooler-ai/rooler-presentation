"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";

import { contactsApi } from "../api/requests";
import { contactKeys } from "../api/query-keys";
import type { ContactsListContactsKind } from "../model/types";

export interface ContactsQueryParams {
  /** `person` or `org` — required by the backend list endpoint. */
  kind: ContactsListContactsKind;
  search?: string;
}

const PAGE_LIMIT = 50;

/** Infinite, page-based list of contacts flattened into rows. */
export function useInfiniteContactsQuery(params: ContactsQueryParams) {
  const scopeKey = useScopeKey();

  return useInfiniteListQuery({
    queryKey: contactKeys.list(scopeKey, params),
    queryFn: (page) =>
      contactsApi.list({
        kind: params.kind,
        search: params.search || undefined,
        page,
        limit: PAGE_LIMIT,
      }),
    cutoff: "pages",
    enabled: Boolean(scopeKey),
  });
}
