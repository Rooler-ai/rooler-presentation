import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { tagsApi } from "../api/tags";
import { tagKeys } from "../api/query-keys";
import { retryNon4xx } from "../lib/get-tag-error";

/** Entities carrying a tag (`GET /tags/{uuid}/items`) — for tag-filtered views. */
export const useTagItemsQuery = (uuid: string | null | undefined, enabled = true) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: [...tagKeys.detail(scopeKey, uuid ?? ""), "items"],
    queryFn: () => tagsApi.itemsWithTag(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid) && enabled,
    retry: retryNon4xx,
  });
};
