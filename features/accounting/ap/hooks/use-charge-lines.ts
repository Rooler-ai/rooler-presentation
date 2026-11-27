"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { useScopeKey, type ScopeKey } from "@/shared/tenancy";
import { ChargeKind } from "@/shared/api/generated/models";
import type {
  ChargeLineCreate,
  ChargeLineUpdate,
  InstallmentRead,
} from "@/shared/api/generated/models";

import { apChargeLinesApi } from "../api/ap-charge-lines";
import { apDriverBalancesApi } from "../api/ap-driver-balances";
import {
  apChargeLinesKeys,
  apDriverPayrollLinesKeys,
  apInstallmentsKeys,
  apPayrollRunsKeys,
} from "../api/query-keys";
import { mapChargeLineToRow, type ChargeLineRow } from "../model/charge-line";

/**
 * Charge lines scoped to a single settlement. The endpoint is top-level, so we
 * always add a `driver_payroll_line.uuid: $eq` predicate to whatever filters the
 * caller passes.
 */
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

/**
 * Charge lines of one source on this settlement.
 *
 * `kind` is a declared query **param**, not a filters clause — it is derived
 * from which FK is set, not a column, so querykit's allowlist cannot express it
 * and it never appears in `query-config`. Same rule as `charged` on the fuel and
 * toll lists.
 */
export const useChargeLinesByKindQuery = (
  dplUuid: string,
  kind: ChargeKind,
  /** Panel rules, merged with the settlement scope — `kind` rides beside them. */
  filters?: string,
) => {
  const scopeKey = useScopeKey();
  const merged = withDplFilter(dplUuid, filters);

  const query = useQuery({
    queryKey: apChargeLinesKeys.list(scopeKey, dplUuid, { kind, filters }),
    queryFn: () => apChargeLinesApi.list({ filters: merged, kind, limit: 100 }),
    enabled: Boolean(scopeKey) && Boolean(dplUuid),
  });

  const rows: ChargeLineRow[] = useMemo(
    () => (query.data?.items ?? []).map(mapChargeLineToRow),
    [query.data?.items],
  );

  return { ...query, rows, total: query.data?.meta.total ?? rows.length };
};

export const useChargeLinesQuery = (dplUuid: string, filters?: string) => {
  const scopeKey = useScopeKey();
  const merged = withDplFilter(dplUuid, filters);

  const query = useQuery({
    queryKey: apChargeLinesKeys.list(scopeKey, dplUuid, { filters }),
    queryFn: () => apChargeLinesApi.list({ filters: merged, limit: 100 }),
    enabled: Boolean(scopeKey) && Boolean(dplUuid),
  });

  const rows: ChargeLineRow[] = useMemo(
    () => (query.data?.items ?? []).map(mapChargeLineToRow),
    [query.data?.items],
  );

  return { ...query, rows, total: query.data?.meta.total ?? rows.length };
};

// ── Mutations ────────────────────────────────────────────────────────────────
// A charge changes the settlement net, so after every write we refresh the
// line list, the parent settlement totals, and the run totals.

type ChargeLineMutationScope = {
  /** Parent driver-payroll-line (settlement) uuid. */
  dplUuid: string;
  /** Parent run uuid (its totals shift too). */
  payrollRunUuid: string;
};

const invalidateChargeLineCaches = (
  queryClient: QueryClient,
  scopeKey: ScopeKey,
  { dplUuid, payrollRunUuid }: ChargeLineMutationScope,
) => {
  void queryClient.invalidateQueries({ queryKey: apChargeLinesKeys.all(scopeKey, dplUuid) });
  void queryClient.invalidateQueries({
    queryKey: apDriverPayrollLinesKeys.totals(scopeKey, dplUuid),
  });
  void queryClient.invalidateQueries({
    queryKey: apPayrollRunsKeys.totals(scopeKey, payrollRunUuid),
  });
};

export const useCreateChargeLineMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ data }: ChargeLineMutationScope & { data: ChargeLineCreate }) =>
      apChargeLinesApi.create(data),
    onSuccess: (_created, scope) => invalidateChargeLineCaches(queryClient, scopeKey, scope),
  });
};

export const useUpdateChargeLineMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({
      lineUuid,
      data,
    }: ChargeLineMutationScope & { lineUuid: string; data: ChargeLineUpdate }) =>
      apChargeLinesApi.patch(lineUuid, data),
    onSuccess: (_updated, scope) => invalidateChargeLineCaches(queryClient, scopeKey, scope),
  });
};

export const useDeleteChargeLineMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ lineUuid }: ChargeLineMutationScope & { lineUuid: string }) =>
      apChargeLinesApi.remove(lineUuid),
    onSuccess: (_void, scope) => invalidateChargeLineCaches(queryClient, scopeKey, scope),
  });
};

/**
 * Take a line off this run, leaving the thing behind it to be collected later
 * (`POST /charge-lines/{uuid}/exclude`).
 *
 * For a balance installment this is the right verb: the installment rolls back
 * to `pending` with its links cleared, so the next run sweeps it. Deleting works
 * too, but reads as "gone" when the debt is not.
 *
 * 409 `ChargeLineSettledLineImmutable` when the driver's payroll line is already
 * settled — detaching there would strand the paydown with no line to reverse it.
 * Recall the settlement first.
 */
export const useExcludeChargeLineMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ lineUuid }: ChargeLineMutationScope & { lineUuid: string }) =>
      apChargeLinesApi.exclude(lineUuid),
    onSuccess: (_result, scope) => invalidateChargeLineCaches(queryClient, scopeKey, scope),
  });
};

/**
 * Put a balance installment on this settlement.
 *
 * There is no "include installment" endpoint — a balance recovery *is* a charge
 * line, so including one means creating the line that points at it. Passing
 * `driver_payroll_line_uuid` attaches it to this settlement immediately rather
 * than leaving it pending.
 *
 * `balance_uuid` is sent alongside `installment_uuid` deliberately: the
 * line's `kind` is derived from which FK is set, and it is the balance FK that
 * makes it `balance`-kind and therefore visible on this tab.
 *
 * No `financial_type_uuid` — a recovery line carries none on purpose, since its
 * type would be category `balance`, which a charge line may not hold.
 *
 * The line is described the way payroll describes it when a run sweeps the
 * installment by itself: with the balance's own description ("Truck loan"),
 * falling back to its type. The installment carries only a summary of its
 * balance, so the description is read from the balance — otherwise the same
 * installment would read differently after being excluded and put back.
 */
export const useIncludeInstallmentMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: async ({
      installment,
      driverUuid,
      dplUuid,
    }: ChargeLineMutationScope & {
      installment: InstallmentRead;
      driverUuid: string;
    }) => {
      const balanceUuid = installment.balance?.uuid;
      const balance = balanceUuid ? await apDriverBalancesApi.get(balanceUuid) : null;
      return apChargeLinesApi.create({
        driver_uuid: driverUuid,
        driver_payroll_line_uuid: dplUuid,
        installment_uuid: installment.uuid,
        balance_uuid: balanceUuid ?? undefined,
        amount: installment.amount,
        description:
          balance?.description?.trim() ||
          installment.balance?.financial_type?.name?.trim() ||
          "Balance installment",
      });
    },
    onSuccess: (_result, scope) => {
      invalidateChargeLineCaches(queryClient, scopeKey, scope);
      // The installment is no longer includable once it has a line.
      void queryClient.invalidateQueries({ queryKey: apInstallmentsKeys.root() });
    },
  });
};
