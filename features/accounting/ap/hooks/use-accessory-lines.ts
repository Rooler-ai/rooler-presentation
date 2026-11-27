"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { fetchAllPages, MAX_PAGE_LIMIT } from "@/shared/api/pagination";
import type {
  PayrollAccessoryLineRead,
  PayrollAccessoryLineUpdate,
} from "@/shared/api/generated/models";
import { mergeFiltersJson } from "@/shared/ui/query-filters";

import { apAccessoryLinesApi } from "../api/ap-accessory-lines";
import {
  apAccessoryLinesKeys,
  apDriverPayrollLinesKeys,
  apPayrollRunsKeys,
} from "../api/query-keys";
import { mapAccessoryLineToRow, type AccessoryLineRow } from "../model/accessory-line";

const safeJsonParse = (s: string): Record<string, unknown> | null => {
  try {
    const parsed = JSON.parse(s);
    return typeof parsed === "object" && parsed ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};

/**
 * Accessory lines for a settlement's driver + run. Accessory lines are top-level
 * (per load + driver), then `include`d into a settlement. Owner: (us).
 *
 * The endpoint does NOT expose a direct `payroll_run.uuid` filter — runs are
 * reached via the indirect path `driver_payroll_line.payroll_run.uuid`. An
 * optional `extraFilters` JSON is merged in for the QueryFilterPanel.
 */
export const useAccessoryLinesQuery = (params: {
  driverUuid: string;
  payrollRunUuid: string;
  extraFilters?: string;
}) => {
  const scopeKey = useScopeKey();
  const queryKeyParams = {
    driver_uuid: params.driverUuid,
    payroll_run_uuid: params.payrollRunUuid,
    filters: params.extraFilters,
  };
  const scopeObj: Record<string, { $eq: string }> = {
    "driver.uuid": { $eq: params.driverUuid },
    "driver_payroll_line.payroll_run.uuid": { $eq: params.payrollRunUuid },
  };
  const extra = params.extraFilters ? safeJsonParse(params.extraFilters) : null;
  const merged = extra ? { ...scopeObj, ...extra } : scopeObj;
  const filters = JSON.stringify(merged);

  const query = useQuery({
    queryKey: apAccessoryLinesKeys.list(scopeKey, queryKeyParams),
    queryFn: () => apAccessoryLinesApi.list({ filters }),
    enabled: Boolean(scopeKey) && Boolean(params.driverUuid) && Boolean(params.payrollRunUuid),
  });

  const rows: AccessoryLineRow[] = useMemo(
    () => (query.data?.items ?? []).map(mapAccessoryLineToRow),
    [query.data?.items],
  );

  return { ...query, rows, total: query.data?.meta.total ?? rows.length };
};

/** Runaway guard on the drain below — far past one driver's pending accessorials. */
const PENDING_SCAN_MAX_PAGES = 10;

/**
 * A driver's pending accessory lines — earned, but on no settlement yet — for
 * the settlement's "Add accessory" picker. Any period.
 *
 * `is_included` isn't filterable; "pending" is `driver_payroll_line.uuid`
 * `$isnull` server-side, with `is_included` kept as a client backstop. Drained,
 * not paged, like the trip picker: the list is one driver's backlog.
 */
export const usePendingAccessoryLinesQuery = (params: {
  driverUuid: string;
  extraFilters?: string;
}) => {
  const scopeKey = useScopeKey();

  const query = useQuery({
    // Under `apAccessoryLinesKeys.all`, so an include refreshes it.
    queryKey: apAccessoryLinesKeys.list(scopeKey, {
      _scan: "pending",
      driver_uuid: params.driverUuid,
      filters: params.extraFilters,
    }),
    queryFn: () => {
      // Shallow merge, later wins — the panel's rules can't widen the scope.
      const filters = mergeFiltersJson(
        params.extraFilters,
        JSON.stringify({
          "driver.uuid": { $eq: params.driverUuid },
          "driver_payroll_line.uuid": { $isnull: true },
        }),
      );
      return fetchAllPages(
        ({ page, limit }) =>
          apAccessoryLinesApi
            .list({ page, limit, filters })
            .then((res) => ({ items: res.items ?? [], meta: res.meta })),
        { limit: MAX_PAGE_LIMIT, maxPages: PENDING_SCAN_MAX_PAGES },
      );
    },
    enabled: Boolean(scopeKey && params.driverUuid),
  });

  const rows = useMemo<PayrollAccessoryLineRead[]>(
    () => (query.data ?? []).filter((line) => !line.is_included),
    [query.data],
  );

  return { ...query, rows };
};

type AccessoryWriteVars = {
  lineUuid: string;
  /** Settlement this section belongs to — for totals invalidation. */
  dplUuid: string;
  payrollRunUuid: string;
};

/** Invalidate the accessory list + the settlement and run totals after a write. */
const useInvalidateAfterAccessoryWrite = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return (dplUuid: string, payrollRunUuid: string) => {
    void queryClient.invalidateQueries({
      queryKey: apAccessoryLinesKeys.all(scopeKey),
    });
    void queryClient.invalidateQueries({
      queryKey: apDriverPayrollLinesKeys.totals(scopeKey, dplUuid),
    });
    void queryClient.invalidateQueries({
      queryKey: apDriverPayrollLinesKeys.detail(scopeKey, dplUuid),
    });
    void queryClient.invalidateQueries({
      queryKey: apPayrollRunsKeys.totals(scopeKey, payrollRunUuid),
    });
  };
};

/** Attach a pending accessory line to this settlement. */
export const useIncludeAccessoryLineMutation = () => {
  const invalidate = useInvalidateAfterAccessoryWrite();

  return useMutation({
    mutationFn: ({ lineUuid, dplUuid }: AccessoryWriteVars) =>
      apAccessoryLinesApi.include(lineUuid, { driver_payroll_line_uuid: dplUuid }),
    onSuccess: (_line, { dplUuid, payrollRunUuid }) => invalidate(dplUuid, payrollRunUuid),
  });
};

/** Detach an included accessory line back to pending. */
export const useExcludeAccessoryLineMutation = () => {
  const invalidate = useInvalidateAfterAccessoryWrite();

  return useMutation({
    mutationFn: ({ lineUuid }: AccessoryWriteVars) => apAccessoryLinesApi.exclude(lineUuid),
    onSuccess: (_line, { dplUuid, payrollRunUuid }) => invalidate(dplUuid, payrollRunUuid),
  });
};

/** Edit a pending accessory line (amount / description). */
export const useUpdateAccessoryLineMutation = () => {
  const invalidate = useInvalidateAfterAccessoryWrite();

  return useMutation({
    mutationFn: ({ lineUuid, data }: AccessoryWriteVars & { data: PayrollAccessoryLineUpdate }) =>
      apAccessoryLinesApi.patch(lineUuid, data),
    onSuccess: (_line, { dplUuid, payrollRunUuid }) => invalidate(dplUuid, payrollRunUuid),
  });
};

/** Remove an accessory line (auto-detaches from the settlement first). */
export const useDeleteAccessoryLineMutation = () => {
  const invalidate = useInvalidateAfterAccessoryWrite();

  return useMutation({
    mutationFn: ({ lineUuid }: AccessoryWriteVars) => apAccessoryLinesApi.remove(lineUuid),
    onSuccess: (_void, { dplUuid, payrollRunUuid }) => invalidate(dplUuid, payrollRunUuid),
  });
};
