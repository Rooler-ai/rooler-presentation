import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { brokerApi } from "@/entities/broker";
import { brokerKeys } from "@/entities/broker";
import type { BrokerCreate, BrokerUpdate } from "@/shared/api/generated/models";

export function useCreateBrokerMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: BrokerCreate) => brokerApi.createBroker(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: brokerKeys.all(scopeKey) });
    },
  });
}

export function useUpdateBrokerMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: BrokerUpdate }) =>
      brokerApi.updateBroker(uuid, data),
    onSuccess: (_result, variables) => {
      void queryClient.invalidateQueries({ queryKey: brokerKeys.all(scopeKey) });
      void queryClient.invalidateQueries({ queryKey: brokerKeys.detail(scopeKey, variables.uuid) });
    },
  });
}
