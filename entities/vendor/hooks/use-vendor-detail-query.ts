import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { vendorsApi } from "../api/vendor-requests";
import { vendorKeys } from "../api/query-keys";

export function useVendorDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: vendorKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => vendorsApi.getVendorDetail(uuid!),
    enabled: Boolean(scopeKey) && Boolean(uuid),
  });
}
