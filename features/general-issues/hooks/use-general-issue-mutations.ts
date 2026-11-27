import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  generalIssuesCreateCompanyGeneralIssue,
  generalIssuesDeleteCompanyGeneralIssue,
  generalIssuesUpdateCompanyGeneralIssue,
} from "@/shared/api/generated/general-issues/general-issues";
import type {
  GeneralIssueCreate,
  GeneralIssueListRead,
  GeneralIssueUpdate,
  PageGeneralIssueListRead,
} from "@/shared/api/generated/models";

import { generalIssuesKeys } from "../api/query-keys";

export const useCreateGeneralIssueMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (payload: GeneralIssueCreate) => generalIssuesCreateCompanyGeneralIssue(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: generalIssuesKeys.all(scopeKey) });
    },
  });
};

export const useUpdateGeneralIssueMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, payload }: { uuid: string; payload: GeneralIssueUpdate }) =>
      generalIssuesUpdateCompanyGeneralIssue(uuid, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: generalIssuesKeys.all(scopeKey) });
    },
  });
};

type InfiniteListData = InfiniteData<PageGeneralIssueListRead>;

/** Patch a single issue in every cached list page (immutably). */
const patchIssueInLists = (
  data: InfiniteListData | undefined,
  uuid: string,
  payload: GeneralIssueUpdate,
): InfiniteListData | undefined => {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: (page.items ?? []).map((item) =>
        item.uuid === uuid ? ({ ...item, ...payload } as GeneralIssueListRead) : item,
      ),
    })),
  };
};

/**
 * Inline (in-table) field edit — optimistically patches just the changed row in
 * the cached list, with rollback on error. Does NOT invalidate the list, so the
 * table is not fully reloaded. Toasts are left to the caller via `mutate` options.
 */
export const useInlineUpdateGeneralIssueMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, payload }: { uuid: string; payload: GeneralIssueUpdate }) =>
      generalIssuesUpdateCompanyGeneralIssue(uuid, payload),
    onMutate: async ({ uuid, payload }) => {
      const listsKey = generalIssuesKeys.lists(scopeKey);
      await queryClient.cancelQueries({ queryKey: listsKey });
      const previous = queryClient.getQueriesData<InfiniteListData>({ queryKey: listsKey });
      queryClient.setQueriesData<InfiniteListData>({ queryKey: listsKey }, (old) =>
        patchIssueInLists(old, uuid, payload),
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      context?.previous?.forEach(([key, data]) => queryClient.setQueryData(key, data));
    },
  });
};

export const useDeleteGeneralIssueMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (uuid: string) => generalIssuesDeleteCompanyGeneralIssue(uuid),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: generalIssuesKeys.all(scopeKey) });
    },
  });
};
