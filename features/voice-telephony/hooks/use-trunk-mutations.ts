"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { voiceTelephonyApi } from "../api/requests";
import { voiceTelephonyKeys } from "../api/query-keys";
import type { RegisterTrunkRequest } from "../model/types";

function useInvalidateTrunks() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => queryClient.invalidateQueries({ queryKey: voiceTelephonyKeys.trunks(scopeKey) });
}

export function useRegisterTrunkMutation() {
  const invalidate = useInvalidateTrunks();
  return useMutation({
    mutationFn: (data: RegisterTrunkRequest) => voiceTelephonyApi.registerTrunk(data),
    onSuccess: () => invalidate(),
  });
}

export function useDeleteTrunkMutation() {
  const invalidate = useInvalidateTrunks();
  return useMutation({
    mutationFn: (uuid: string) => voiceTelephonyApi.deleteTrunk(uuid),
    onSuccess: () => invalidate(),
  });
}
