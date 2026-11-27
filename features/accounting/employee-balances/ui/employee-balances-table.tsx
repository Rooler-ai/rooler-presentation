"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";

import { useMe } from "@/entities/user";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  showApiErrorToast,
  showSuccessToast,
  useShowCompanyColumn,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import { employeeBalancesApi } from "../api/employee-balances";
import { useReopenEmployeeBalanceMutation } from "../hooks/use-employee-balance-mutations";
import { useInfiniteEmployeeBalancesQuery } from "../hooks/use-employee-balances-query";
import { mapEmployeeBalanceToRow } from "../model/employee-balance";
import { EmployeeBalanceCloseDialog } from "./employee-balance-close-dialog";
import { EmployeeBalanceCreateDialog } from "./employee-balance-create-dialog";
import { getEmployeeBalancesColumns } from "./employee-balances-columns";

/** The Employee tab's own filter key, so its rules never mix with the Driver / Vendor tabs' `?filters=`. */
export const EMPLOYEE_BALANCES_FILTERS_PARAM = "employee_filters";

export interface EmployeeBalancesTableProps {
  /** Navigate to a balance detail route. */
  onOpenBalance: (balanceUuid: string) => void;
}

/**
 * The Employee tab of Balances: one row per balance, ALL statuses (a Status
 * rule in the filter panel narrows the scope) — the employee twin of the
 * driver balances table.
 */
export function EmployeeBalancesTable({ onOpenBalance }: EmployeeBalancesTableProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [closingUuid, setClosingUuid] = useState<string | null>(null);
  const [reopeningUuid, setReopeningUuid] = useState<string | null>(null);

  // ── Filters / URL state ─────────────────────────────────────────────────
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "employee-balances",
    employeeBalancesApi.queryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(EMPLOYEE_BALANCES_FILTERS_PARAM);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const reopenMutation = useReopenEmployeeBalanceMutation();
  const canUpdate = useCan(PERMISSIONS.EMPLOYEE_PAY_UPDATE);
  const canCreate = useCan(PERMISSIONS.EMPLOYEE_PAY_PAY);
  const showCompany = useShowCompanyColumn();
  // Their own balance is read-only to the viewer (nobody changes their own pay).
  const viewerUuid = useMe().user?.uuid ?? null;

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
  } = useInfiniteEmployeeBalancesQuery({ filters });

  const rows = useMemo(() => reads.map(mapEmployeeBalanceToRow), [reads]);

  const columns = useMemo(
    () =>
      getEmployeeBalancesColumns({
        onOpenBalance,
        onCloseBalance: setClosingUuid,
        onReopenBalance: setReopeningUuid,
        pendingStatusUuid: reopenMutation.isPending ? reopeningUuid : null,
        canUpdate,
        viewerUuid,
        showCompany,
      }),
    [onOpenBalance, reopenMutation.isPending, reopeningUuid, canUpdate, viewerUuid, showCompany],
  );

  const handleReopenConfirm = () => {
    if (!reopeningUuid) return;
    reopenMutation.mutate(reopeningUuid, {
      onSuccess: () => {
        showSuccessToast("Employee balance reopened.");
        setReopeningUuid(null);
      },
      onError: (error) => showApiErrorToast(error, "Could not reopen the balance."),
    });
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-4">
      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId="employee-balances-table"
          emptyState="No employee balances yet."
          flushToolbar
          columns={columns}
          data={rows}
          getRowId={(row) => row.uuid}
          enableSelection
          isLoading={isLoading}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          toolbarVariant="bar"
          compactLayout
          onRowClick={(row) => onOpenBalance(row.uuid)}
          renderToolbarAfterSettings={
            canCreate ? (
              <Button
                className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
                onClick={() => setCreateOpen(true)}
              >
                <Plus className="mr-1.5 size-4" />
                New balance
              </Button>
            ) : null
          }
          /* `query-config.quick_filters` — the dimensions the backend ranks first
             for this entity. Renders nothing when it declares none. */
          renderToolbarLeft={() => (
            <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
          )}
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
            <>
              <QueryFilterError
                isError={isListError}
                error={listError}
                fallback="Failed to load employee balances"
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
          }
        />
      </div>

      {canCreate ? (
        <EmployeeBalanceCreateDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          onCreated={(balance) => onOpenBalance(balance.uuid)}
        />
      ) : null}

      {closingUuid ? (
        <EmployeeBalanceCloseDialog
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
        description="It will resume taking installments from the employee's pay."
        confirmLabel="Reopen"
        variant="default"
        contentClassName="sm:max-w-sm"
        isPending={reopenMutation.isPending}
        onConfirm={handleReopenConfirm}
      />
    </div>
  );
}
