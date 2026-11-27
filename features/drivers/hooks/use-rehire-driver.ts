"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { DriverRehire } from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";

import { driversKeys } from "../api/query-keys";
import { driverRehireApi } from "../api/rehire";

/**
 * The driver's newest stint at an accessible company, `null` when they never
 * had one. A POOL driver with a past stint is an ex-employee — the ⋮ menu
 * offers Rehire, preset to that stint's company; without one they were never
 * hired and only Assign applies.
 */
export function useDriverLastEmploymentQuery(driverUuid: string, enabled = true) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: driversKeys.lastEmployment(scopeKey, driverUuid),
    queryFn: () => driverRehireApi.lastEmployment(driverUuid),
    enabled: Boolean(scopeKey) && Boolean(driverUuid) && enabled,
  });
}

/**
 * `POST /hr/drivers/{uuid}/rehire` — a new stint at `company_uuid`, a pending
 * contract and a fresh onboarding run. The caller always sends the company:
 * the backend's default is the LAST stint's company, which is not what a
 * one-company page implies. A company other than the last one also needs
 * `driver:assign` (403 otherwise).
 */
export function useRehireDriverMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ driverUuid, data }: { driverUuid: string; data: DriverRehire }) =>
      driverRehireApi.rehire(driverUuid, data),
    // The driver leaves the pool: its row, contract, stints and the menu's
    // Hire / Rehire / Terminate gates all change — the whole drivers root goes.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: driversKeys.all(scopeKey) }),
  });
}
