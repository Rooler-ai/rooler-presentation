"use client";

import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { aiExternalConnectorListExternalCalls } from "@/shared/api/generated/ai-external-connector/ai-external-connector";
import type { AiExternalConnectorListExternalCallsParams } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { externalConnectorKeys } from "../api/query-keys";

const PAGE_SIZE = 50;

/**
 * `GET /ai/external/calls` — the connector's audit log (`ai:external_manage`),
 * a querykit list paged on scroll. The table passes `filters` / `sort` / `search`.
 */
export function useInfiniteExternalCalls(
  params: Omit<AiExternalConnectorListExternalCallsParams, "page" | "limit">,
) {
  const scopeKey = useScopeKey();
  const canManage = useCan(PERMISSIONS.AI_EXTERNAL_MANAGE);
  return useInfiniteListQuery({
    queryKey: externalConnectorKeys.callsList(scopeKey, params),
    queryFn: (page) => aiExternalConnectorListExternalCalls({ ...params, page, limit: PAGE_SIZE }),
    enabled: Boolean(scopeKey) && canManage,
  });
}
