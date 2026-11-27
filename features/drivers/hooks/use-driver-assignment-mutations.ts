"use client";

import { hashKey, useMutation, useQueryClient } from "@tanstack/react-query";

import {
  driversAssignDriverToCompany,
  driversTransferDriverBetweenCompanies,
  driversUnassignDriverFromCompany,
} from "@/shared/api/generated/drivers/drivers";
import type {
  DriverCompanyAssign,
  DriverCompanyTransfer,
  DriverCompanyUnassign,
  DriverRead,
} from "@/shared/api/generated/models";
import {
  isInSelection,
  useCompanySelection,
  useKnownAccessibleCompanies,
  useScopeKey,
} from "@/shared/tenancy";

import { driversKeys } from "../api/query-keys";

/**
 * Assign (pool → company: opens an employment), Unassign (ends it — the
 * driver goes to the pool with truck, trailer, co-driver, dispatcher, load,
 * teams cleared and status `ready`) and Transfer (company → company in one
 * transaction) — `POST /drivers/{uuid}/assign | unassign | transfer`, each
 * answering the updated `DriverRead`. Every one needs `driver:assign`.
 *
 * On success the answer seeds the detail cache when the driver is still
 * visible under the page's selection (the pool is visible everywhere);
 * otherwise the detail is refetched and its 404 shows the "moved" state. Then
 * the ROOT key is invalidated: the lists are partitioned by selection, and the
 * stints, the contract and the menu's Hire / Rehire gates all sit under it.
 */
export function useDriverAssignmentMutations() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const selection = useCompanySelection();
  const accessible = useKnownAccessibleCompanies();

  const settle = (driver: DriverRead) => {
    const detailKey = driversKeys.detail(scopeKey, driver.uuid);
    const detailHash = hashKey(detailKey);
    const visible =
      !driver.company ||
      selection.kind === "all" ||
      isInSelection(driver.company.uuid, selection, accessible);
    if (visible) queryClient.setQueryData(detailKey, driver);
    void queryClient.invalidateQueries({
      queryKey: driversKeys.root(),
      // The seeded detail is fresh — refetching it would only repeat the
      // answer. Its exact key only: the detail's sub-queries (current
      // assignment, fuel card, AI summary, …) share the prefix and did change.
      predicate: (query) => !(visible && query.queryHash === detailHash),
    });
  };

  const assign = useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: DriverCompanyAssign }) =>
      driversAssignDriverToCompany(uuid, data),
    onSuccess: settle,
  });
  const unassign = useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: DriverCompanyUnassign }) =>
      driversUnassignDriverFromCompany(uuid, data),
    onSuccess: settle,
  });
  const transfer = useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: DriverCompanyTransfer }) =>
      driversTransferDriverBetweenCompanies(uuid, data),
    onSuccess: settle,
  });

  return { assign, unassign, transfer };
}
