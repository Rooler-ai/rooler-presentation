"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { useScopeKey, type ScopeKey } from "@/shared/tenancy";
import type { PayLineCreate, PayLineUpdate } from "@/shared/api/generated/models";

import { apPayLinesApi } from "../api/ap-pay-lines";
import { apDriverPayrollLinesKeys, apPayLinesKeys, apPayrollRunsKeys } from "../api/query-keys";
import { mapPayLineToRow, type PayLineRow } from "../model/pay-line";

/** Pay lines are top-level; scope the list to a settlement via filters. */
const withDplFilter = (dplUuid: string, filters?: string): string | undefined => {
  const scoped = { "driver_payroll_line.uuid": { $eq: dplUuid } };
  if (!filters) return JSON.stringify(scoped);
  try {
    const external = JSON.parse(filters) as Record<string, unknown>;
    return JSON.stringify({ ...external, ...scoped });
  } catch {
    return JSON.stringify(scoped);
  }
};

export const usePayLinesQuery = (dplUuid: string, filters?: string) => {
  const scopeKey = useScopeKey();
  const merged = withDplFilter(dplUuid, filters);

  const query = useQuery({
    queryKey: apPayLinesKeys.list(scopeKey, dplUuid, { filters }),
    queryFn: () => apPayLinesApi.list({ filters: merged, limit: 100 }),
    enabled: Boolean(scopeKey) && Boolean(dplUuid),
  });

  const rows: PayLineRow[] = useMemo(
    () => (query.data?.items ?? []).map(mapPayLineToRow),
    [query.data?.items],
  );

  return { ...query, rows, total: query.data?.meta.total ?? rows.length };
};

// ── Mutations ────────────────────────────────────────────────────────────────

type PayLineMutationScope = {
  /** Parent driver-payroll-line (settlement) uuid. */
  dplUuid: string;
  /** Parent run uuid (its totals shift too). */
  payrollRunUuid: string;
};

const invalidatePayLineCaches = (
  queryClient: QueryClient,
  scopeKey: ScopeKey,
  { dplUuid, payrollRunUuid }: PayLineMutationScope,
) => {
  void queryClient.invalidateQueries({ queryKey: apPayLinesKeys.all(scopeKey, dplUuid) });
  void queryClient.invalidateQueries({
    queryKey: apDriverPayrollLinesKeys.totals(scopeKey, dplUuid),
  });
  void queryClient.invalidateQueries({
    queryKey: apPayrollRunsKeys.totals(scopeKey, payrollRunUuid),
  });
};

export const useCreatePayLineMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ data }: PayLineMutationScope & { data: PayLineCreate }) =>
      apPayLinesApi.create(data),
    onSuccess: (_created, scope) => invalidatePayLineCaches(queryClient, scopeKey, scope),
  });
};

export const useUpdatePayLineMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({
      lineUuid,
      data,
    }: PayLineMutationScope & { lineUuid: string; data: PayLineUpdate }) =>
      apPayLinesApi.patch(lineUuid, data),
    onSuccess: (_updated, scope) => invalidatePayLineCaches(queryClient, scopeKey, scope),
  });
};

export const useDeletePayLineMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ lineUuid }: PayLineMutationScope & { lineUuid: string }) =>
      apPayLinesApi.remove(lineUuid),
    onSuccess: (_void, scope) => invalidatePayLineCaches(queryClient, scopeKey, scope),
  });
};
