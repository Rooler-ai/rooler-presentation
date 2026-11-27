import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { tagsApi } from "../api/tags";
import { tagKeys } from "../api/query-keys";
import { retryNon4xx } from "../lib/get-tag-error";

/** Tags currently attached to one owner entity — drives the chips on a form. */
export const useOwnerTagsQuery = (ownerType: string, ownerUuid: string | null | undefined) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: tagKeys.owner(scopeKey, ownerType, ownerUuid ?? ""),
    queryFn: () => tagsApi.listForOwner(ownerType, ownerUuid as string),
    enabled: Boolean(scopeKey) && Boolean(ownerUuid),
    retry: retryNon4xx,
  });
};
