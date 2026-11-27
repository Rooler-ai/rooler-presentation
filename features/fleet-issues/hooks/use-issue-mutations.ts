"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { fleetIssuesApi } from "../api/requests";
import { fleetIssuesKeys } from "../api/query-keys";
import { IssueStatusEnum, type IssueCreate, type IssueUpdate } from "../model/types";

function useInvalidateIssues() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return (uuid?: string) => {
    queryClient.invalidateQueries({ queryKey: fleetIssuesKeys.all(scopeKey) });
    if (uuid) {
      queryClient.invalidateQueries({ queryKey: fleetIssuesKeys.detail(scopeKey, uuid) });
    }
  };
}

export function useCreateIssueMutation() {
  const invalidate = useInvalidateIssues();
  return useMutation({
    mutationFn: (data: IssueCreate) => fleetIssuesApi.create(data),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateIssueMutation() {
  const invalidate = useInvalidateIssues();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: IssueUpdate }) =>
      fleetIssuesApi.update(uuid, data),
    onSuccess: (_r, { uuid }) => invalidate(uuid),
  });
}

export function useDeleteIssueMutation() {
  const invalidate = useInvalidateIssues();
  return useMutation({
    mutationFn: (uuid: string) => fleetIssuesApi.remove(uuid),
    onSuccess: () => invalidate(),
  });
}

export function useArchiveIssueMutation() {
  const invalidate = useInvalidateIssues();
  return useMutation({
    mutationFn: ({ uuid, archived }: { uuid: string; archived: boolean }) =>
      archived ? fleetIssuesApi.archive(uuid) : fleetIssuesApi.unarchive(uuid),
    onSuccess: (_r, { uuid }) => invalidate(uuid),
  });
}

/** "Complete" = move the issue to resolved (no dedicated endpoint yet). */
export function useCompleteIssueMutation() {
  const invalidate = useInvalidateIssues();
  return useMutation({
    mutationFn: (uuid: string) => fleetIssuesApi.update(uuid, { status: IssueStatusEnum.resolved }),
    onSuccess: (_r, uuid) => invalidate(uuid),
  });
}
