"use client";

import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrFeedbackApi } from "../api/requests";
import { hrFeedbackKeys } from "../api/query-keys";
import type { FeedbackRead, PageFeedbackRead } from "../model/types";

type InfiniteListData = InfiniteData<PageFeedbackRead>;

const patchRow = (
  data: InfiniteListData | undefined,
  updated: FeedbackRead,
): InfiniteListData | undefined => {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: (page.items ?? []).map((item) => (item.uuid === updated.uuid ? updated : item)),
    })),
  };
};

const removeRow = (
  data: InfiniteListData | undefined,
  uuid: string,
): InfiniteListData | undefined => {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: (page.items ?? []).filter((item) => item.uuid !== uuid),
    })),
  };
};

export function useAcknowledgeFeedbackMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (uuid: string) => hrFeedbackApi.acknowledge(uuid),
    onSuccess: (updated) => {
      queryClient.setQueryData(hrFeedbackKeys.detail(scopeKey, updated.uuid), updated);
      queryClient.setQueriesData<InfiniteListData>(
        { queryKey: hrFeedbackKeys.lists(scopeKey) },
        (old) => patchRow(old, updated),
      );
      // Summary recomputes unacknowledged count.
      void queryClient.invalidateQueries({ queryKey: hrFeedbackKeys.summary(scopeKey) });
    },
  });
}

export function useDeleteFeedbackMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (uuid: string) => hrFeedbackApi.remove(uuid),
    onSuccess: (_res, uuid) => {
      queryClient.removeQueries({ queryKey: hrFeedbackKeys.detail(scopeKey, uuid) });
      queryClient.setQueriesData<InfiniteListData>(
        { queryKey: hrFeedbackKeys.lists(scopeKey) },
        (old) => removeRow(old, uuid),
      );
      void queryClient.invalidateQueries({ queryKey: hrFeedbackKeys.summary(scopeKey) });
    },
  });
}
