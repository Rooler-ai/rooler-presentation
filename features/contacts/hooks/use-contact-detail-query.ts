"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { contactsApi } from "../api/requests";
import { contactKeys } from "../api/query-keys";

/** Single contact (auto-detects person/org) — `GET /api/v1/core/contacts/{uuid}`. */
export function useContactDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: contactKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => contactsApi.get(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid),
  });
}
