"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { ArBatchCreate } from "@/shared/api/generated/models";

import { loadsApi } from "../api/loads";
import { loadsKeys } from "../api/query-keys";

export const useCreateLoadsBatchMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: Pick<ArBatchCreate, "load_uuids">) => loadsApi.createArBatch(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: loadsKeys.all(scopeKey),
      });
    },
  });
};
