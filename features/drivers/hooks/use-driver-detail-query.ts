import { useQuery } from "@tanstack/react-query";
import { driversGetDriver } from "@/shared/api/generated/drivers/drivers";
import { isNotFoundError } from "@/shared/lib/errors";
import { isUuid } from "@/shared/lib/uuid";
import { useScopeKey } from "@/shared/tenancy";
import { driversKeys } from "../api/query-keys";

export type UseDriverDetailQueryOptions = {
  /** When set, query runs only if `uuid` is truthy and this flag is true. */
  enabled?: boolean;
};

export function useDriverDetailQuery(uuid: string | null, opts?: UseDriverDetailQueryOptions) {
  const scopeKey = useScopeKey();
  /* URL params can carry junk ("true" from a malformed link) — never fetch
     `/drivers/{uuid}` with it. */
  const baseEnabled = isUuid(uuid);
  const enabled = opts?.enabled !== undefined ? baseEnabled && opts.enabled : baseEnabled;

  return useQuery({
    queryKey: driversKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => driversGetDriver(uuid!),
    enabled,
    // A 404 is final — the driver is gone or employed at a company that is not
    // selected (ADR 0007) — so it is not retried (see `useTruckDetailQuery`).
    retry: (failureCount, error) => !isNotFoundError(error) && failureCount < 3,
  });
}
