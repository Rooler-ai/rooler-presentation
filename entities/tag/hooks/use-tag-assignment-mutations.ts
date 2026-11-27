import { useMutation, useQueryClient } from "@tanstack/react-query";
import { showErrorToast } from "@/shared/ui";
import { useScopeKey } from "@/shared/tenancy";
import { tagsApi } from "../api/tags";
import { tagKeys } from "../api/query-keys";
import { getTagErrorMessage } from "../lib/get-tag-error";
import type { TagAssignByName, TagsOnOwnerResponse } from "../model/types";

interface OwnerContext {
  ownerType: string;
  ownerUuid: string;
}

/**
 * Attach a tag by name (find-or-create on the backend). Optimistically adds
 * the chip to the owner's tag list; rolls back on error.
 */
export const useAttachTag = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (body: TagAssignByName) => tagsApi.attach(body),

    onMutate: async (body: TagAssignByName) => {
      const ownerKey = tagKeys.owner(scopeKey, body.owner_type, body.owner_uuid);
      await queryClient.cancelQueries({ queryKey: ownerKey });
      const snapshot = queryClient.getQueryData<TagsOnOwnerResponse>(ownerKey);

      if (snapshot) {
        const exists = snapshot.tags.some((t) => t.name.toLowerCase() === body.name.toLowerCase());
        if (!exists) {
          const now = new Date().toISOString();
          queryClient.setQueryData<TagsOnOwnerResponse>(ownerKey, {
            ...snapshot,
            tags: [
              ...snapshot.tags,
              {
                uuid: `optimistic-${body.name}`,
                name: body.name,
                color: body.color ?? null,
                description: null,
                created_at: now,
                updated_at: now,
              },
            ],
          });
        }
      }

      return { ownerKey, snapshot };
    },

    onError: (error, _body, ctx) => {
      if (ctx?.snapshot) {
        queryClient.setQueryData(ctx.ownerKey, ctx.snapshot);
      }
      showErrorToast(getTagErrorMessage(error, "Failed to add tag."));
    },

    onSettled: (_data, _error, body) => {
      void queryClient.invalidateQueries({
        queryKey: tagKeys.owner(scopeKey, body.owner_type, body.owner_uuid),
      });
      void queryClient.invalidateQueries({ queryKey: tagKeys.lists(scopeKey) });
    },
  });
};

/** Detach a tag from an owner. Optimistically removes the chip. */
export const useDetachTag = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ tagUuid, ownerType, ownerUuid }: OwnerContext & { tagUuid: string }) =>
      tagsApi.detach(tagUuid, ownerType, ownerUuid),

    onMutate: async ({ tagUuid, ownerType, ownerUuid }) => {
      const ownerKey = tagKeys.owner(scopeKey, ownerType, ownerUuid);
      await queryClient.cancelQueries({ queryKey: ownerKey });
      const snapshot = queryClient.getQueryData<TagsOnOwnerResponse>(ownerKey);

      if (snapshot) {
        queryClient.setQueryData<TagsOnOwnerResponse>(ownerKey, {
          ...snapshot,
          tags: snapshot.tags.filter((t) => t.uuid !== tagUuid),
        });
      }

      return { ownerKey, snapshot };
    },

    onError: (error, _vars, ctx) => {
      if (ctx?.snapshot) {
        queryClient.setQueryData(ctx.ownerKey, ctx.snapshot);
      }
      showErrorToast(getTagErrorMessage(error, "Failed to remove tag."));
    },

    onSettled: (_data, _error, { ownerType, ownerUuid }) => {
      void queryClient.invalidateQueries({
        queryKey: tagKeys.owner(scopeKey, ownerType, ownerUuid),
      });
    },
  });
};
