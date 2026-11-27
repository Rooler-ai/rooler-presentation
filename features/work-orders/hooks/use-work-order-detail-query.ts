import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { workOrdersGetWorkOrder } from "@/shared/api/generated/work-orders/work-orders";
import { workOrdersKeys } from "../api/query-keys";

export function useWorkOrderDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: workOrdersKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => workOrdersGetWorkOrder(uuid!),
    enabled: Boolean(scopeKey && uuid),
  });
}
