import { useQuery } from "@tanstack/react-query";
import { isNotFoundError } from "@/shared/lib/errors";
import { useScopeKey } from "@/shared/tenancy";
import { trailersGetTrailer } from "@/shared/api/generated/trailers/trailers";
import { trailersKeys } from "../api/query-keys";

/**
 * One trailer under the page's selection. A 404 is final — the trailer is gone
 * or at a company that is not selected (ADR 0007) — so it is not retried (see
 * `useTruckDetailQuery`, also for `retryOnMount`).
 */
export function useTrailerDetailQuery(
  uuid: string | null,
  options: { retryOnMount?: boolean } = {},
) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: trailersKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => trailersGetTrailer(uuid!),
    enabled: Boolean(scopeKey && uuid),
    retry: (failureCount, error) => !isNotFoundError(error) && failureCount < 3,
    retryOnMount: options.retryOnMount,
  });
}
