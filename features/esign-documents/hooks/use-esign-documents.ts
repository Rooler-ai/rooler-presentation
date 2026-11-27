"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import { esignKeys } from "@/entities/esign";
import { eSignListEsignDocuments } from "@/shared/api/generated/e-sign/e-sign";
import type { EsignBoardDocumentRead } from "@/shared/api/generated/models";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

/** Rows per request — scrolling the grid loads the next page. */
export const ESIGN_DOCUMENTS_PAGE_SIZE = 25;

export interface EsignDocumentsListParams {
  search?: string;
  filters?: string;
}

/**
 * `GET /esign/documents` — every document with its package and owner, paged.
 * No `sort` is sent: the backend's default puts open items first (`you`,
 * `driver`, `driver_opened`), then `updated_at` newest first. Off without
 * `signature:read`.
 */
export function useEsignDocuments({ search, filters }: EsignDocumentsListParams) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);
  const params = { search: search || undefined, filters, limit: ESIGN_DOCUMENTS_PAGE_SIZE };

  const query = useInfiniteQuery({
    queryKey: esignKeys.list(scopeKey, "documents", params),
    queryFn: ({ pageParam }) => eSignListEsignDocuments({ ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.has_next ? last.meta.page + 1 : undefined),
    enabled: Boolean(scopeKey) && canRead,
  });

  const rows: EsignBoardDocumentRead[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
}
