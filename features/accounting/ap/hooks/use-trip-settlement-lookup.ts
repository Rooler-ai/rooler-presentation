"use client";

import { useMemo } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { PayrollRunStatus, DriverPayrollLineStatus } from "@/shared/api/generated/models";
import { tripsGetTripSettlementEndpoint } from "@/shared/api/generated/trips/trips";

import { apDriverPayrollLinesApi } from "../api/ap-driver-payroll-lines";
import { apDriverPayrollLinesKeys, apTripSettlementKeys } from "../api/query-keys";

export interface TripSettlementTarget {
  /** Driver payroll line the trip's pay sits on — what a correction addresses. */
  dplUuid: string;
  /** Its payroll run, needed to refresh run totals after a correction. */
  payrollRunUuid: string;
  statementNumber: string | null;
}

/**
 * The settlement line this trip's pay landed on **for one driver**, when that
 * line can still be corrected.
 *
 * `GET /trips/{uuid}/settlement` returns one entry per driver payroll line and
 * names neither driver, so a team trip's two lines are indistinguishable from
 * it alone — each line's own record is read to attribute it. That is one extra
 * request on a solo trip, which is the ordinary case.
 *
 * Returns null unless the run is still `pending` and the line still
 * `unsettled`: past that the statement has snapshotted the money, and AP's own
 * screen refuses the edit for the same reason.
 */
/** Why a trip's pay cannot be corrected right now, in an operator's words. */
export type TripSettlementBlocker =
  "not-on-a-run" | "run-not-editable" | "other-driver" | "lookup-failed" | null;

export function useTripSettlementLookup(
  tripUuid: string | null,
  driverUuid: string | null,
  options?: { enabled?: boolean },
): {
  target: TripSettlementTarget | null;
  blocker: TripSettlementBlocker;
  /** The trip is on a payroll run at all — the gate for showing anything. */
  isOnARun: boolean;
  isLoading: boolean;
} {
  const scopeKey = useScopeKey();
  const enabled = Boolean(scopeKey) && Boolean(tripUuid) && (options?.enabled ?? true);

  const settlementsQuery = useQuery({
    queryKey: apTripSettlementKeys.forTrip(scopeKey, tripUuid ?? ""),
    queryFn: () => tripsGetTripSettlementEndpoint(tripUuid!),
    enabled,
  });

  /* Only lines that are still open are worth resolving a driver for. */
  const correctable = useMemo(
    () =>
      (settlementsQuery.data ?? []).filter(
        (entry) =>
          entry.run_status === PayrollRunStatus.pending &&
          entry.status === DriverPayrollLineStatus.unsettled,
      ),
    [settlementsQuery.data],
  );

  /* Only now does an `/accounting/*` request happen, and only for a trip the
     trips-domain read already said is on a draft run. A dispatcher's load —
     which is on no run — never reaches this line. */
  const lineQueries = useQueries({
    queries: correctable.map((entry) => ({
      queryKey: apDriverPayrollLinesKeys.detail(scopeKey, entry.statement_uuid),
      queryFn: () => apDriverPayrollLinesApi.get(entry.statement_uuid),
      enabled,
    })),
  });

  const target = useMemo(() => {
    if (!driverUuid) return null;
    const index = lineQueries.findIndex((query) => query.data?.driver?.uuid === driverUuid);
    if (index === -1) return null;
    const entry = correctable[index];
    return entry
      ? {
          dplUuid: entry.statement_uuid,
          payrollRunUuid: entry.settlement_uuid,
          statementNumber: entry.statement_number ?? null,
        }
      : null;
    // `lineQueries` is a fresh array each render; its resolved data is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [correctable, driverUuid, lineQueries.map((q) => q.data?.driver?.uuid).join("|")]);

  const isLoading = settlementsQuery.isLoading || lineQueries.some((query) => query.isLoading);

  /* Which gate closed, so the caller can say so instead of hiding the action
     and leaving "nothing happens" as the only feedback. */
  const blocker: TripSettlementBlocker = (() => {
    if (isLoading || target) return null;
    // A failed read is not "no settlement": the interceptor reported it, the
    // menu says the check itself failed instead of a wrong reason (F049).
    if (settlementsQuery.isError || lineQueries.some((query) => query.isError)) {
      return "lookup-failed";
    }
    const settlements = settlementsQuery.data ?? [];
    if (settlements.length === 0) return "not-on-a-run";
    if (correctable.length === 0) return "run-not-editable";
    return "other-driver";
  })();

  return {
    target,
    blocker,
    isOnARun: (settlementsQuery.data ?? []).length > 0,
    isLoading,
  };
}
