"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { sopKeys } from "../api/query-keys";
import { sopReadKeyFor } from "../lib/languages";
import type { SopDetail } from "../model/types";

const sameKey = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((part, index) => Object.is(part, b[index]));

/**
 * After a write that answers the SOP (`SopDetail`: create, PATCH, review,
 * retire, publish, a published translation, an acknowledgment): puts the
 * answer in its read's cache — the plain read, or the read in the answer's
 * language (`sopReadKeyFor`) — and marks every other read of the SOP stale
 * (the other languages, versions, diffs, drafts) and every library list, in
 * every selection, since an SOP belongs to the organization, not a company.
 */
export function useApplySopDetail() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useCallback(
    (sop: SopDetail) => {
      const detailKey = sopKeys.detail(scopeKey, sop.uuid);
      const answerKey = sopReadKeyFor(scopeKey, sop);
      queryClient.setQueryData(answerKey, sop);
      void queryClient.invalidateQueries({
        queryKey: detailKey,
        predicate: (query) => !sameKey(query.queryKey, answerKey),
      });
      void queryClient.invalidateQueries({
        queryKey: sopKeys.root(),
        predicate: (query) => query.queryKey.includes("list"),
      });
    },
    [queryClient, scopeKey],
  );
}
