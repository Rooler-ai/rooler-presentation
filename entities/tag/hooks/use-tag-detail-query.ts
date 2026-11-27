import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { tagsApi } from "../api/tags";
import { tagKeys } from "../api/query-keys";
import { retryNon4xx } from "../lib/get-tag-error";

/** Tag detail incl. `assignment_count` — used by the delete confirmation. */
export const useTagDetailQuery = (uuid: string | null | undefined, enabled = true) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: tagKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => tagsApi.detail(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid) && enabled,
    retry: retryNon4xx,
  });
};
