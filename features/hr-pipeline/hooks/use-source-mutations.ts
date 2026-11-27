"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey, type ScopeKey } from "@/shared/tenancy";
import {
  hrPipelineApi,
  hrPipelineKeys,
  type RecruitmentSourceCreate,
  type RecruitmentSourceRead,
  type RecruitmentSourceUpdate,
} from "@/entities/hr-pipeline";

function useInvalidateSources(scopeKey: ScopeKey) {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: hrPipelineKeys.sources(scopeKey) });
}

export function useCreateSourceMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const invalidate = useInvalidateSources(scopeKey);

  return useMutation({
    mutationFn: (data: RecruitmentSourceCreate) => hrPipelineApi.createSource(data),
    onSuccess: (created) => {
      queryClient.setQueryData<RecruitmentSourceRead[]>(hrPipelineKeys.sources(scopeKey), (old) =>
        old ? [...old, created] : [created],
      );
      invalidate();
    },
  });
}

export function useUpdateSourceMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const invalidate = useInvalidateSources(scopeKey);

  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: RecruitmentSourceUpdate }) =>
      hrPipelineApi.updateSource(uuid, data),
    onSuccess: (updated) => {
      queryClient.setQueryData<RecruitmentSourceRead[]>(hrPipelineKeys.sources(scopeKey), (old) =>
        (old ?? []).map((s) => (s.uuid === updated.uuid ? updated : s)),
      );
      invalidate();
    },
  });
}

export function useDeleteSourceMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const invalidate = useInvalidateSources(scopeKey);

  return useMutation({
    mutationFn: (uuid: string) => hrPipelineApi.deleteSource(uuid),
    onSuccess: (_res, uuid) => {
      queryClient.setQueryData<RecruitmentSourceRead[]>(hrPipelineKeys.sources(scopeKey), (old) =>
        (old ?? []).filter((s) => s.uuid !== uuid),
      );
      invalidate();
    },
  });
}
