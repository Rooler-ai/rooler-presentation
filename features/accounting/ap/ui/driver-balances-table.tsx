"use client";

import React, { useMemo, useState } from "react";

import { DataGridTable } from "@/shared/ui/data-grid-table";
import { ConfirmDialog, showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import { cn } from "@/shared/lib/cn";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  scopeReferenceField,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { FINANCIAL_TYPE_FIELD, financialTypeRefScope } from "@/shared/lib/financial-type-scope";
import { accountingApV2BalancesQueryConfig } from "@/shared/api/generated/accounting-—-ap-v2-balances/accounting-—-ap-v2-balances";

import { useInfiniteDriverBalancesQuery } from "../hooks/use-driver-balances-query";
import { useReopenDriverBalanceMutation } from "../hooks/use-driver-balance-mutations";
import { mapBalanceToRow, type BalanceOwnerKind } from "../model/driver-balance";
import { getDriverBalancesColumns } from "./driver-balances-columns";
import { DriverBalanceCreateDialog } from "./driver-balance-create-dialog";
import { DriverBalanceCloseDialog } from "./driver-balance-close-dialog";
import { NewBalanceButton } from "./balance-table-controls";
import { PERMISSIONS, useCan } from "@/shared/rbac";

export interface DriverBalancesTableProps {
  /** Navigate to a balance detail route. */
  onOpenBalance: (balanceUuid: string) => void;
  /** Scope the list to a single driver (per-driver balances view). At most one of driverUuid/vendorUuid. */
  driverUuid?: string;
  /** Display name for the scoped driver — locks the create form to them. */
  driverName?: string;
  /** Scope the list to a single vendor (per-vendor balances view). At most one of driverUuid/vendorUuid. */
  vendorUuid?: string;
  /** Display name for the scoped vendor — locks the create form to them. */
  vendorName?: string;
  /**
   * Unscoped list filtered client-side to one holder kind (the Vendor tab
   * landing: every vendor-held balance, not one vendor's). Ignored once
   * driverUuid/vendorUuid locks the list to a single holder. New balances
   * from this table show the matching picker (no driver/vendor toggle).
   */
  ownerKind?: BalanceOwnerKind;
  /**
   * Query-param the filter panel reads/writes. Override when more than one
   * filterable table shares a route (the driver detail page's Accounting tab),
   * so their `?filters=` state does not collide.
   */
  filtersParamKey?: string;
  /**
   * Drop the toolbar — filters, the New-balance CTA and row selection —
   * leaving a bare table. For hosts that embed the list as one titled section
   * among several (the driver detail page's Accounting tab).
   */
  hideToolbar?: boolean;
  /**
   * Size the grid to its rows instead of filling the host's height — few rows
   * then leave the space below them free. It still shrinks and scrolls once the
   * rows exceed a height the host caps.
   */
  autoHeight?: boolean;
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode;
}

export function DriverBalancesTable({
  onOpenBalance,
  driverUuid,
  driverName,
  vendorUuid,
  vendorName,
  ownerKind,
  filtersParamKey,
  hideToolbar = false,
  autoHeight = false,
  renderToolbar,
}: DriverBalancesTableProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [closingUuid, setClosingUuid] = useState<string | null>(null);
  const [reopeningUuid, setReopeningUuid] = useState<string | null>(null);

  // ── Filters / URL state ─────────────────────────────────────────────────
  const { data: rawQueryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "ap-driver-balances",
    accountingApV2BalancesQueryConfig,
  );
  // The picker behind `financial_type.uuid` searches one table holding every
  // category, so this board says it means the balance types.
  const queryConfig = useMemo(
    () =>
      scopeReferenceField(rawQueryConfig, FINANCIAL_TYPE_FIELD, financialTypeRefScope("balance")),
    [rawQueryConfig],
  );
  const { rules, setRules } = useUrlFilterRules(filtersParamKey);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const reopenMutation = useReopenDriverBalanceMutation();
  const canUpdate = useCan(PERMISSIONS.AP_PAYROLL_UPDATE);

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows: reads,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    // All statuses by default (the header sums the full position); a Status
    // rule in the filter panel narrows it — no separate status dropdown.
  } = useInfiniteDriverBalancesQuery({ driverUuid, vendorUuid, status: null, filters });

  const rows = useMemo(() => {
    const mapped = reads.map(mapBalanceToRow);
    // Unscoped + ownerKind: filter client-side to one holder kind (there is
    // no server-side "vendor is set" filter to lean on — same tradeoff as
    // the drivers-with-balances landing list makes for the Driver tab).
    if (!driverUuid && !vendorUuid && ownerKind) {
      return mapped.filter((row) => row.ownerKind === ownerKind);
    }
    return mapped;
  }, [reads, driverUuid, vendorUuid, ownerKind]);

  const columns = useMemo(
    () =>
      getDriverBalancesColumns({
        onOpenBalance,
        onCloseBalance: setClosingUuid,
        onReopenBalance: setReopeningUuid,
        pendingStatusUuid: reopenMutation.isPending ? reopeningUuid : null,
        canUpdate,
      }),
    [onOpenBalance, reopenMutation.isPending, reopeningUuid, canUpdate],
  );

  const handleReopenConfirm = () => {
    if (!reopeningUuid) return;
    reopenMutation.mutate(reopeningUuid, {
      onSuccess: () => {
        showSuccessToast("Driver balance reopened.");
        setReopeningUuid(null);
      },
      onError: (error) => showErrorToast(getErrorMessage(error)),
    });
  };

  return (
    <div className={cn("flex min-h-0 w-full flex-col gap-4", autoHeight ? "max-h-full" : "h-full")}>
      <div className={cn("flex min-h-0 flex-col", !autoHeight && "flex-1")}>
        <DataGridTable
          autoHeight={autoHeight}
          tableId={
            driverUuid
              ? "driver-balances-table-by-driver"
              : vendorUuid
                ? "driver-balances-table-by-vendor"
                : ownerKind === "vendor"
                  ? "driver-balances-table-vendor-tab"
                  : "driver-balances-table"
          }
          emptyState={
            driverUuid
              ? "No balances for this driver."
              : vendorUuid
                ? "No balances for this vendor."
                : ownerKind === "vendor"
                  ? "No vendor balances yet."
                  : undefined
          }
          flushToolbar
          columns={columns}
          data={rows}
          getRowId={(row) => row.uuid}
          // Bulk actions live in the toolbar, so selection has nowhere to go
          // once it is hidden.
          enableSelection={!hideToolbar}
          isLoading={isLoading}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          toolbarVariant="bar"
          compactLayout
          onRowClick={(row) => onOpenBalance(row.uuid)}
          renderToolbar={hideToolbar ? () => null : renderToolbar}
          renderToolbarAfterSettings={<NewBalanceButton onClick={() => setCreateOpen(true)} />}
          /* `query-config.quick_filters` — the dimensions the backend ranks first
             for this entity. Renders nothing when it declares none. */
          renderToolbarLeft={
            hideToolbar
              ? undefined
              : () => <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
          }
          renderToolbarEnd={
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className="size-9 shadow-none"
            />
          }
          renderBeforeBody={
            hideToolbar ? null : (
              <>
                <QueryFilterError
                  isError={isListError}
                  error={listError}
                  fallback="Failed to load driver balances"
                  onRetry={() => void refetchList()}
                  isRetrying={isListFetching}
                />
                <QueryFilterPanel
                  config={queryConfig}
                  rules={rules}
                  onChange={setRules}
                  open={filtersOpen}
                />
              </>
            )
          }
        />
      </div>

      <DriverBalanceCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(balance) => onOpenBalance(balance.uuid)}
        ownerKind={driverUuid ? "driver" : vendorUuid ? "vendor" : (ownerKind ?? "driver")}
        driverUuid={driverUuid}
        driverName={driverName}
        vendorUuid={vendorUuid}
        vendorName={vendorName}
      />

      {closingUuid ? (
        <DriverBalanceCloseDialog
          balanceUuid={closingUuid}
          open={Boolean(closingUuid)}
          onOpenChange={(open) => !open && setClosingUuid(null)}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(reopeningUuid)}
        onOpenChange={(open) => {
          if (!open) setReopeningUuid(null);
        }}
        title="Reopen this balance?"
        description="It will resume accruing payroll deductions."
        confirmLabel="Reopen"
        variant="default"
        contentClassName="sm:max-w-sm"
        isPending={reopenMutation.isPending}
        onConfirm={handleReopenConfirm}
      />
    </div>
  );
}

export default React.memo(DriverBalancesTable);
