"use client";

import { hashKey, useMutation, useQueryClient } from "@tanstack/react-query";

import {
  trucksAssignTruckToCompany,
  trucksTransferTruckBetweenCompanies,
  trucksUnassignTruckFromCompany,
} from "@/shared/api/generated/trucks/trucks";
import type {
  TruckCompanyAssign,
  TruckRead,
  TruckCompanyTransfer,
  TruckCompanyUnassign,
} from "@/shared/api/generated/models";
import {
  isInSelection,
  useCompanySelection,
  useKnownAccessibleCompanies,
  useScopeKey,
} from "@/shared/tenancy";

import { trucksKeys } from "../api/query-keys";

/**
 * Assign (pool → company), Unassign (company → pool) and Transfer (company →
 * company) of one truck — `POST /trucks/{uuid}/assign | unassign | transfer`,
 * each answering the updated `TruckRead`. Every one needs `truck:assign`.
 *
 * On success the answer seeds the detail cache when the truck is still visible
 * under the page's selection (the pool is visible everywhere); otherwise the
 * detail is refetched and its 404 shows the "moved" state. Then the ROOT key
 * is invalidated, not the page's scope: the lists are partitioned by
 * selection and the row left one company's partition for another's. The
 * company periods sit under the same root.
 */
export function useTruckAssignmentMutations() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const selection = useCompanySelection();
  const accessible = useKnownAccessibleCompanies();

  const settle = (truck: TruckRead) => {
    const detailKey = trucksKeys.detail(scopeKey, truck.uuid);
    const detailHash = hashKey(detailKey);
    const visible =
      !truck.company ||
      selection.kind === "all" ||
      isInSelection(truck.company.uuid, selection, accessible);
    if (visible) queryClient.setQueryData(detailKey, truck);
    void queryClient.invalidateQueries({
      queryKey: trucksKeys.root(),
      // The seeded detail is fresh — refetching it would only repeat the
      // answer. Its exact key only: the detail's sub-queries (current
      // assignment, fuel card, AI summary, …) share the prefix and did change.
      predicate: (query) => !(visible && query.queryHash === detailHash),
    });
  };

  const assign = useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: TruckCompanyAssign }) =>
      trucksAssignTruckToCompany(uuid, data),
    onSuccess: settle,
  });
  const unassign = useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: TruckCompanyUnassign }) =>
      trucksUnassignTruckFromCompany(uuid, data),
    onSuccess: settle,
  });
  const transfer = useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: TruckCompanyTransfer }) =>
      trucksTransferTruckBetweenCompanies(uuid, data),
    onSuccess: settle,
  });

  return { assign, unassign, transfer };
}
