"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { accountingApV2InstallmentsList } from "@/shared/api/generated/accounting-—-ap-v2-installments/accounting-—-ap-v2-installments";
import { InstallmentSplitStatus } from "@/shared/api/generated/models";
import type { InstallmentRead } from "@/shared/api/generated/models";

import { apInstallmentsKeys } from "../api/query-keys";

/**
 * The schedule behind one driver balance, oldest first.
 *
 * A balance may have none — installments only exist when the account was opened
 * with a repayment plan — so an empty list is the normal case, not an error.
 *
 * Fetched rather than read off the balance: the web `DriverBalanceRead` carries
 * no `installments` array (only the mobile `BalanceDetail` does), so the list
 * endpoint scoped to this balance is the source.
 */
export const useBalanceInstallmentsQuery = (balanceUuid: string | null | undefined) => {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: apInstallmentsKeys.forBalance(scopeKey, balanceUuid ?? ""),
    queryFn: () =>
      accountingApV2InstallmentsList({
        filters: JSON.stringify({ "balance.uuid": { $eq: balanceUuid } }),
        sort: "installment_number:asc",
        limit: 100,
      }),
    enabled: Boolean(scopeKey) && Boolean(balanceUuid),
  });

  const rows: InstallmentRead[] = query.data?.items ?? [];
  return { ...query, rows, total: query.data?.meta?.total ?? rows.length };
};

/**
 * A driver's installments that are not yet on any run — the candidates for
 * inclusion on this settlement.
 *
 * `status: pending` is the server-side scope; the `charge_line` check is a belt
 * on top, because an installment that already produced a line is on a run and
 * offering it again would double-charge the driver.
 */
export const useIncludableInstallmentsQuery = (driverUuid: string | null | undefined) => {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: apInstallmentsKeys.includable(scopeKey, driverUuid ?? ""),
    queryFn: () =>
      accountingApV2InstallmentsList({
        filters: JSON.stringify({
          "driver.uuid": { $eq: driverUuid },
          status: { $eq: InstallmentSplitStatus.pending },
        }),
        sort: "installment_number:asc",
        limit: 100,
      }),
    enabled: Boolean(scopeKey) && Boolean(driverUuid),
  });

  const rows: InstallmentRead[] = (query.data?.items ?? []).filter((i) => !i.charge_line);
  return { ...query, rows, total: rows.length };
};
