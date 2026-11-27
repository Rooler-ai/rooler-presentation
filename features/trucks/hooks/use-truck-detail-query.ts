import { useQuery } from "@tanstack/react-query";
import { isNotFoundError } from "@/shared/lib/errors";
import { useScopeKey } from "@/shared/tenancy";
import { trucksGetTruck } from "@/shared/api/generated/trucks/trucks";
import { trucksKeys } from "../api/query-keys";

/**
 * One truck under the page's selection. A 404 is final here — the truck is
 * gone or at a company that is not selected (ADR 0007) — so it is not retried:
 * the default three attempts would keep the skeleton up for seconds before the
 * "not in the selected companies" state could show.
 *
 * `retryOnMount: false` is for a reader that mounts INSIDE that 404 state (the
 * History tab, which keeps rendering through it): a mount that retried the
 * fetch would reset the query to pending — there is no data to keep — and the
 * page, seeing "loading", would unmount the reader, land on the 404 again and
 * mount it again, without end. The page's own observer keeps the default.
 */
export function useTruckDetailQuery(uuid: string | null, options: { retryOnMount?: boolean } = {}) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: trucksKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => trucksGetTruck(uuid!),
    enabled: Boolean(scopeKey && uuid),
    retry: (failureCount, error) => !isNotFoundError(error) && failureCount < 3,
    retryOnMount: options.retryOnMount,
  });
}
