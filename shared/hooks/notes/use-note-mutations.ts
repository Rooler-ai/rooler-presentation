import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKeyOptional } from "@/shared/tenancy";
import type { NoteCreate } from "@/shared/api/generated/models";
import type { NoteOwnerType } from "@/shared/lib/notes/types";

import { notesFeatureApi } from "@/shared/lib/notes/api";
import { notesKeys } from "@/shared/lib/notes/query-keys";

export function useCreateNoteMutation(params: {
  ownerUuid: string;
  ownerType: NoteOwnerType;
  limit: number;
}) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKeyOptional();

  return useMutation({
    mutationFn: (data: Omit<NoteCreate, "owner_uuid" | "owner_type">) =>
      notesFeatureApi.create({
        ...data,
        owner_uuid: params.ownerUuid,
        owner_type: params.ownerType,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: notesKeys.infinite(scopeKey, params.ownerType, params.ownerUuid, params.limit),
      });
    },
  });
}

export function useUpdateNoteMutation(params: {
  ownerUuid: string;
  ownerType: NoteOwnerType;
  limit: number;
}) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKeyOptional();

  return useMutation({
    mutationFn: ({ uuid, content }: { uuid: string; content: string }) =>
      notesFeatureApi.update(uuid, { content }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: notesKeys.infinite(scopeKey, params.ownerType, params.ownerUuid, params.limit),
      });
    },
  });
}

export function useDeleteNoteMutation(params: {
  ownerUuid: string;
  ownerType: NoteOwnerType;
  limit: number;
}) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKeyOptional();

  return useMutation({
    mutationFn: (uuid: string) => notesFeatureApi.delete(uuid),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: notesKeys.infinite(scopeKey, params.ownerType, params.ownerUuid, params.limit),
      });
    },
  });
}
