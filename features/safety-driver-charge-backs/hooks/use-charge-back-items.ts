"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// Deep import: see `../api/query-keys`.
import { safetyKeys } from "@/entities/safety/api";
import {
  safetyPayDecisionsGetChargeBackItems,
  safetyPayDecisionsSaveChargeBackItems,
} from "@/shared/api/generated/safety-pay-decisions/safety-pay-decisions";
import type { ChargeBackItemsSave } from "@/shared/api/generated/models";
import { isUuid } from "@/shared/lib/uuid";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { chargeBackItemsKeys } from "../api/query-keys";

/**
 * `GET /safety/drivers/{uuid}/charge-back-items` (`pay_decision:read`) — the
 * lease's charge-back list of the driver's CURRENT contract (handoff safety 12
 * §8). `applies` is true only for lease_operator / lease_owner / owner_operator
 * contracts; a company driver still answers 200 with `applies: false` rather
 * than 404, so the caller decides whether to show the section (favor hiding).
 */
export function useChargeBackItemsQuery(driverUuid: string | null) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.PAY_DECISION_READ);
  const enabled = canRead && Boolean(scopeKey) && isUuid(driverUuid);

  return useQuery({
    queryKey: chargeBackItemsKeys.detail(scopeKey, driverUuid ?? "none"),
    queryFn: () => safetyPayDecisionsGetChargeBackItems(driverUuid!),
    enabled,
  });
}

/**
 * `PUT /safety/drivers/{uuid}/charge-back-items` (`pay_rule:manage`) —
 * replaces the whole list (and the owner-operator's settling business, when
 * sent). 409 "This driver has no current contract to record the lease on." —
 * the caller surfaces it with `showApiErrorToast`. On success every
 * pay-decisions query refetches (the approval flow follows the list).
 */
export function useSaveChargeBackItemsMutation(driverUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (body: ChargeBackItemsSave) =>
      safetyPayDecisionsSaveChargeBackItems(driverUuid, body),
    onSuccess: (read) => {
      queryClient.setQueryData(chargeBackItemsKeys.detail(scopeKey, driverUuid), read);
      // `loaded` and the list decide how a pay decision is approved (the
      // "lease lists this charge" confirmation, the preselected business), so
      // the pay-decisions queue and its details refetch.
      return queryClient.invalidateQueries({
        queryKey: safetyKeys.area(scopeKey, "pay_decisions"),
      });
    },
  });
}
