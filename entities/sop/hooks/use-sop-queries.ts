"use client";

import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import type {
  SopLibraryDiffVersionsParams,
  SopLibraryListSopsParams,
} from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { useQueryConfig } from "@/shared/ui/query-filters";

import { sopKeys } from "../api/query-keys";
import { sopApi } from "../api/requests";

/** Rows per page of the library. */
export const SOPS_PAGE_SIZE = 50;

/** Every SOP read needs `department:read` (the backend's gate on `/core/sops`). */
const useCanReadSops = () => useCan(PERMISSIONS.DEPARTMENT_READ);

/** `GET /core/sops/query-config` — the library's filters, sorts and search. */
export const useSopsQueryConfig = () => useQueryConfig("sops", sopApi.queryConfig);

/**
 * `GET /core/sops` — the library, paged as the grid scrolls; by title unless
 * a header sorts it. Blank `search` / `filters` stay off the request.
 */
export function useSopsListQuery({
  sort,
  search,
  filters,
}: Pick<SopLibraryListSopsParams, "sort" | "search" | "filters"> = {}) {
  const scopeKey = useScopeKey();
  const canRead = useCanReadSops();
  const params = useMemo<SopLibraryListSopsParams>(
    () => ({
      limit: SOPS_PAGE_SIZE,
      sort: sort ?? "title:asc",
      ...(search ? { search } : {}),
      ...(filters ? { filters } : {}),
    }),
    [sort, search, filters],
  );
  return useInfiniteListQuery({
    queryKey: sopKeys.library(scopeKey, params),
    queryFn: (page) => sopApi.list({ ...params, page }),
    enabled: Boolean(scopeKey) && canRead,
    placeholderData: keepPreviousData,
  });
}

/**
 * `GET /core/sops/{uuid}` — the SOP page's read (`current_html`, versions in
 * brief, `can_edit` / `can_publish`). With `language` (another than the SOP's
 * own — `sopRequestedLanguage`) the text in that language when a translation
 * exists, with `translation` saying what it is; switching languages keeps the
 * text on screen until the other one arrives.
 */
export function useSopQuery(sopUuid: string | null | undefined, language?: string | null) {
  const scopeKey = useScopeKey();
  const canRead = useCanReadSops();
  const uuid = sopUuid ?? "";
  return useQuery({
    queryKey: language
      ? sopKeys.inLanguage(scopeKey, uuid, language)
      : sopKeys.detail(scopeKey, uuid),
    queryFn: () => sopApi.get(sopUuid as string, language ? { language } : undefined),
    enabled: Boolean(scopeKey) && Boolean(sopUuid) && canRead,
    // The same SOP in another language: keep the text until the switch lands; never another SOP's.
    placeholderData: (previous) => (previous?.uuid === sopUuid ? previous : undefined),
  });
}

/** `GET /core/sops/{uuid}/versions` — the history, newest first. */
export function useSopVersionsQuery(sopUuid: string | null | undefined, enabled = true) {
  const scopeKey = useScopeKey();
  const canRead = useCanReadSops();
  return useQuery({
    queryKey: sopKeys.versions(scopeKey, sopUuid ?? ""),
    queryFn: () => sopApi.versions(sopUuid as string),
    enabled: Boolean(scopeKey) && Boolean(sopUuid) && canRead && enabled,
  });
}

/** `GET /core/sops/{uuid}/versions/{versionUuid}` — one version's content, `html`, `markdown`. */
export function useSopVersionQuery(
  sopUuid: string | null | undefined,
  versionUuid: string | null | undefined,
) {
  const scopeKey = useScopeKey();
  const canRead = useCanReadSops();
  return useQuery({
    queryKey: sopKeys.version(scopeKey, sopUuid ?? "", versionUuid ?? ""),
    queryFn: () => sopApi.version(sopUuid as string, versionUuid as string),
    enabled: Boolean(scopeKey) && Boolean(sopUuid) && Boolean(versionUuid) && canRead,
    // A published version never changes.
    staleTime: Infinity,
  });
}

/**
 * `GET /core/sops/{uuid}/diff` — block by block. `{}` asks for the backend's
 * default (the current version against the one before it). Pass
 * `enabled: false` while the SOP has no published version: the backend
 * answers 404 then.
 */
export function useSopDiffQuery(
  sopUuid: string | null | undefined,
  params: SopLibraryDiffVersionsParams,
  enabled = true,
) {
  const scopeKey = useScopeKey();
  const canRead = useCanReadSops();
  return useQuery({
    queryKey: sopKeys.diff(scopeKey, sopUuid ?? "", params),
    queryFn: () => sopApi.diff(sopUuid as string, params),
    enabled: Boolean(scopeKey) && Boolean(sopUuid) && canRead && enabled,
    placeholderData: keepPreviousData,
  });
}
