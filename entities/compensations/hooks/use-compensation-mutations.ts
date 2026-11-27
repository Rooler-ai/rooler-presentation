import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { CompensationCreate, CompensationUpdate } from "@/shared/api/generated/models";

import { compensationsApi } from "../api/compensations";
import { compensationKeys } from "../api/query-keys";
import type { CompensationSource } from "../model/types";

export const useCreateCompensationMutation = (source: CompensationSource, sourceUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (body: CompensationCreate) => compensationsApi.create(source, sourceUuid, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: compensationKeys.list(scopeKey, source, sourceUuid),
      });
    },
  });
};

export const useUpdateCompensationMutation = (source: CompensationSource, sourceUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, body }: { uuid: string; body: CompensationUpdate }) =>
      compensationsApi.update(source, sourceUuid, uuid, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: compensationKeys.list(scopeKey, source, sourceUuid),
      });
    },
  });
};

export const useDeleteCompensationMutation = (source: CompensationSource, sourceUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (uuid: string) => compensationsApi.remove(source, sourceUuid, uuid),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: compensationKeys.list(scopeKey, source, sourceUuid),
      });
    },
  });
};
