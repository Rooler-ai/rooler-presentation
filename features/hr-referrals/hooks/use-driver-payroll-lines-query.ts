"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrReferralsApi } from "../api/requests";
import { hrReferralsKeys } from "../api/query-keys";
import { DriverPayrollLineStatus } from "../model/types";

const PAGE_LIMIT = 50;

/**
 * Unsettled payroll lines for one driver — the candidates a referral bonus can
 * be attached to. `unsettled` = calculated but not yet disbursed, so still
 * editable; settled/cancelled lines are excluded.
 */
export function useDriverPayrollLinesQuery(driverUuid: string | null | undefined, enabled = true) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: [...hrReferralsKeys.all(scopeKey), "payroll-lines", driverUuid ?? "none"] as const,
    queryFn: () =>
      hrReferralsApi.listPayrollLines({
        filters: JSON.stringify({
          "driver.uuid": { $eq: driverUuid },
          status: { $eq: DriverPayrollLineStatus.unsettled },
        }),
        sort: "created_at:desc",
        page: 1,
        limit: PAGE_LIMIT,
      }),
    enabled: enabled && Boolean(scopeKey) && Boolean(driverUuid),
  });
}
