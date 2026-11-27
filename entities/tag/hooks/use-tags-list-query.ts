import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { tagsApi } from "../api/tags";
import { tagKeys } from "../api/query-keys";
import { retryNon4xx } from "../lib/get-tag-error";

export interface TagsListQueryParams {
  search?: string;
  limit?: number;
  offset?: number;
}

/** Global tag list — drives both the management table and the control's type-ahead. */
export const useTagsListQuery = (params: TagsListQueryParams = {}) => {
  const scopeKey = useScopeKey();
  const listParams = {
    search: params.search?.trim() || undefined,
    limit: params.limit,
    offset: params.offset,
  };

  return useQuery({
    queryKey: tagKeys.list(scopeKey, listParams),
    queryFn: () => tagsApi.list(listParams),
    enabled: Boolean(scopeKey),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: retryNon4xx,
  });
};
