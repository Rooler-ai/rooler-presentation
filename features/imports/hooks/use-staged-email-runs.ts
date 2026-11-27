"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  importsCommit,
  importsCommitAsync,
  importsListRuns,
} from "@/shared/api/generated/imports/imports";
import type { ImportKind } from "@/shared/api/generated/models";

import { importsKeys } from "../api/query-keys";

/**
 * Statements the email watchdog fetched and staged (`uploaded` + source=email)
 * — the review queue on /settings/integrations. A rule never commits; these
 * rows wait for a person.
 */
export function useStagedEmailRunsQuery({ enabled }: { enabled?: boolean } = {}) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: [...importsKeys.runs(scopeKey), "staged-email"] as const,
    queryFn: () =>
      importsListRuns({
        filters: JSON.stringify({ source: { $eq: "email" }, status: { $eq: "uploaded" } }),
        sort: "created_at:desc",
        limit: 50,
      }),
    enabled: Boolean(scopeKey) && enabled !== false,
  });
}

/**
 * Commit a staged run on its stored file with NO column_mapping override —
 * the watchdog's auto-mapping stands (there is no endpoint to re-read a
 * staged run's mapping, so a mapping editor is not possible yet).
 */
export function useCommitStagedRunMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ kind, runUuid }: { kind: ImportKind; runUuid: string }) =>
      importsCommit(kind, runUuid, {}),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: importsKeys.runs(scopeKey) }),
  });
}

/** Async variant for big sheets — progress rides the existing task card. */
export function useCommitStagedRunAsyncMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ kind, runUuid }: { kind: ImportKind; runUuid: string }) =>
      importsCommitAsync(kind, runUuid, {}),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: importsKeys.runs(scopeKey) }),
  });
}
