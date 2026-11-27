import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { brokerApi } from "@/entities/broker";
import { brokerKeys } from "@/entities/broker";

export function useBrokerDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: brokerKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => brokerApi.getBrokerDetail(uuid!),
    enabled: Boolean(scopeKey) && Boolean(uuid),
  });
}
