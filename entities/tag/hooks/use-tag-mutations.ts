import { useMutation, useQueryClient } from "@tanstack/react-query";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { useScopeKey } from "@/shared/tenancy";
import { tagsApi } from "../api/tags";
import { tagKeys } from "../api/query-keys";
import { getTagErrorMessage } from "../lib/get-tag-error";
import type { TagCreate, TagUpdate } from "../model/types";

/** Create a global tag (management view). */
export const useCreateTag = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (body: TagCreate) => tagsApi.create(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: tagKeys.all(scopeKey) });
    },
    onError: (error) => {
      showErrorToast(getTagErrorMessage(error, "Failed to create tag."));
    },
  });
};

/** Rename / recolor a tag. */
export const useUpdateTag = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, body }: { uuid: string; body: TagUpdate }) => tagsApi.update(uuid, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: tagKeys.all(scopeKey) });
    },
    onError: (error) => {
      showErrorToast(getTagErrorMessage(error, "Failed to update tag."));
    },
  });
};

/** Delete a tag (clears its assignments; surfaces the cleared count). */
export const useDeleteTag = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (uuid: string) => tagsApi.delete(uuid),
    onSuccess: (res) => {
      const cleared = res.cleared_assignments;
      showSuccessToast(
        cleared > 0
          ? `Tag deleted — cleared ${cleared} assignment${cleared === 1 ? "" : "s"}.`
          : "Tag deleted.",
      );
      void queryClient.invalidateQueries({ queryKey: tagKeys.all(scopeKey) });
    },
    onError: (error) => {
      showErrorToast(getTagErrorMessage(error, "Failed to delete tag."));
    },
  });
};
