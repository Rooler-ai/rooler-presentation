"use client";

import { hashKey, useMutation, useQueryClient } from "@tanstack/react-query";

import {
  trailersAssignTrailerToCompany,
  trailersTransferTrailerBetweenCompanies,
  trailersUnassignTrailerFromCompany,
} from "@/shared/api/generated/trailers/trailers";
import type {
  TrailerCompanyAssign,
  TrailerRead,
  TrailerCompanyTransfer,
  TrailerCompanyUnassign,
} from "@/shared/api/generated/models";
import {
  isInSelection,
  useCompanySelection,
  useKnownAccessibleCompanies,
  useScopeKey,
} from "@/shared/tenancy";

import { trailersKeys } from "../api/query-keys";

/**
 * Assign (pool → company), Unassign (company → pool) and Transfer (company →
 * company) of one trailer — `POST /trailers/{uuid}/assign | unassign | transfer`,
 * each answering the updated `TrailerRead`. Every one needs `trailer:assign`.
 *
 * On success the answer seeds the detail cache when the trailer is still visible
 * under the page's selection (the pool is visible everywhere); otherwise the
 * detail is refetched and its 404 shows the "moved" state. Then the ROOT key
 * is invalidated, not the page's scope: the lists are partitioned by
 * selection and the row left one company's partition for another's. The
 * company periods sit under the same root.
 */
export function useTrailerAssignmentMutations() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const selection = useCompanySelection();
  const accessible = useKnownAccessibleCompanies();

  const settle = (trailer: TrailerRead) => {
    const detailKey = trailersKeys.detail(scopeKey, trailer.uuid);
    const detailHash = hashKey(detailKey);
    const visible =
      !trailer.company ||
      selection.kind === "all" ||
      isInSelection(trailer.company.uuid, selection, accessible);
    if (visible) queryClient.setQueryData(detailKey, trailer);
    void queryClient.invalidateQueries({
      queryKey: trailersKeys.root(),
      // The seeded detail is fresh — refetching it would only repeat the
      // answer. Its exact key only: the detail's sub-queries (current
      // assignment, fuel card, AI summary, …) share the prefix and did change.
      predicate: (query) => !(visible && query.queryHash === detailHash),
    });
  };

  const assign = useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: TrailerCompanyAssign }) =>
      trailersAssignTrailerToCompany(uuid, data),
    onSuccess: settle,
  });
  const unassign = useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: TrailerCompanyUnassign }) =>
      trailersUnassignTrailerFromCompany(uuid, data),
    onSuccess: settle,
  });
  const transfer = useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: TrailerCompanyTransfer }) =>
      trailersTransferTrailerBetweenCompanies(uuid, data),
    onSuccess: settle,
  });

  return { assign, unassign, transfer };
}
