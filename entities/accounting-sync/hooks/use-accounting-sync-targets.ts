import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { PERMISSIONS, usePermissions, type Permission } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { accountingSyncApi } from "../api/accounting-sync";
import { accountingSyncKeys } from "../api/query-keys";
import { accountingSyncPlatforms, type AccountingSyncPlatform } from "../model/sync-run";

/** The permission behind each document's Sync — holding any of them reads the targets. */
const SYNC_PERMISSIONS: readonly string[] = [
  PERMISSIONS.BILLS_UPDATE,
  PERMISSIONS.AP_PAYROLL_UPDATE,
  PERMISSIONS.EMPLOYEE_PAY_UPDATE,
  PERMISSIONS.AR_BATCH_UPDATE,
  PERMISSIONS.FUEL_TRANSACTION_UPDATE,
  PERMISSIONS.TOLL_UPDATE,
  PERMISSIONS.WORK_ORDER_UPDATE,
];

export interface AccountingSyncTargets {
  /** The accounting connections of the selected companies, one per connection. */
  platforms: AccountingSyncPlatform[];
  /** The read is on its way — nothing can be offered yet. */
  isLoading: boolean;
  /** The read failed: what the companies can sync with is not known. */
  isError: boolean;
}

/**
 * Where documents can be synced to: per selected company, the accounting
 * connections its documents can go to (`GET /accounting/accounting-sync/targets`).
 * One small read, shared by every Sync control of a page.
 *
 * Unlike the integrations list it needs no `integration:read` — the accountant,
 * who posts the bills, reads it like anyone who may sync. A user with none of
 * the Sync permissions is not asked at all: there is nothing they could send.
 */
export const useAccountingSyncTargets = (): AccountingSyncTargets => {
  const scopeKey = useScopeKey();
  const permissions = usePermissions();
  const maySync = SYNC_PERMISSIONS.some((permission) => permissions?.includes(permission));
  const query = useQuery({
    queryKey: accountingSyncKeys.targets(scopeKey),
    queryFn: accountingSyncApi.targets,
    enabled: Boolean(scopeKey) && maySync,
  });
  const items = query.data?.items;

  return useMemo(
    () => ({
      platforms: accountingSyncPlatforms(items ?? []),
      isLoading: maySync && query.isPending,
      isError: query.isError,
    }),
    [items, maySync, query.isPending, query.isError],
  );
};

export interface AccountingSyncListOffer {
  /**
   * Whether the list gets the Sync action for its checked rows: a platform
   * exists and the user may update the documents (`permission`).
   */
  offered: boolean;
  /**
   * One of the selected companies has an accounting connection — the list
   * shows its "Sync" column, whoever looks.
   */
  connected: boolean;
  /** "QuickBooks" — for the sentence behind a batch row's count. */
  systemName: string;
}

/**
 * What a list is offered of the accounting sync. `permission` is the update
 * permission of the list's documents (`PERMISSIONS.BILLS_UPDATE`); left out —
 * a list that only shows the column — `offered` stays `false`.
 *
 * Each feature wraps it once with its documents and its caches
 * (`useBillsAccountingSync`, `useTollsAccountingSync`…).
 */
export const useAccountingSyncListOffer = (permission?: Permission): AccountingSyncListOffer => {
  const { platforms } = useAccountingSyncTargets();
  const permissions = usePermissions();
  const mayUpdate = permission ? (permissions?.includes(permission) ?? false) : false;
  return useMemo(() => {
    const names = [...new Set(platforms.map((platform) => platform.systemName))];
    const connected = platforms.length > 0;
    return {
      offered: connected && mayUpdate,
      connected,
      systemName: names.length === 1 ? (names[0] ?? "Accounting") : "Accounting",
    };
  }, [platforms, mayUpdate]);
};
