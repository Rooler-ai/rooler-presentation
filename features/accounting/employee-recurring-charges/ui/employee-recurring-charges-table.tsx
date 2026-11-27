"use client";

import { useCallback, useMemo, useState } from "react";

import { Button } from "@/shared/ui/components/button";
import { IconPlus } from "@/shared/ui/icons";
import { useMe } from "@/entities/user";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { cn } from "@/shared/lib/cn";
import { useDebouncedValue } from "@/shared/hooks";
import {
  ConfirmDialog,
  SearchField,
  showApiErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
  useShowCompanyColumn,
} from "@/shared/ui";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilter,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import { employeeRecurringChargesApi } from "../api/employee-recurring-charges";
import { useInfiniteEmployeeRecurringChargesQuery } from "../hooks/use-employee-recurring-charges-query";
import {
  useDeleteEmployeeRecurringChargeMutation,
  useSetEmployeeRecurringChargeActiveMutation,
} from "../hooks/use-employee-recurring-charge-mutations";
import type { EmployeeRecurringChargeRow } from "../model/employee-recurring-charge";
import { getEmployeeRecurringChargeColumns } from "./employee-recurring-charges-columns";
import { EmployeeRecurringChargeFormDialog } from "./employee-recurring-charge-form-dialog";

/**
 * `is_active` is pinned as the toolbar's first quick filter (with Active /
 * Inactive wording) regardless of where the backend ranks it, so it is kept
 * out of the config-driven row — two controls over one filter would fight.
 * It stays available in the panel like any other field.
 */
const QUICK_FILTER_EXCLUDE = ["is_active"];

const IS_ACTIVE_OPTIONS = [
  { value: "true", label: "Active" },
  { value: "false", label: "Inactive" },
];

export interface EmployeeRecurringChargesTableProps {
  /**
   * Query-param the filter panel reads/writes. Override when more than one
   * filterable table shares a route, so their `?filters=` state does not collide.
   */
  filtersParamKey?: string;
  /**
   * Size the grid to its rows instead of filling the host's height — few rows
   * then leave the space below them free.
   */
  autoHeight?: boolean;
}

/**
 * Employee recurring charges list with create / edit / pause / stop — the
 * employee twin of the driver slice's `RecurringChargesTable`. Reading needs
 * `employee_pay:read` (the host gates the tab); every write is behind
 * `employee_pay:update` and hidden without it.
 */
export function EmployeeRecurringChargesTable({
  filtersParamKey,
  autoHeight = false,
}: EmployeeRecurringChargesTableProps = {}) {
  // ── Filters / URL state ─────────────────────────────────────────────────
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "employee-recurring-charges",
    employeeRecurringChargesApi.queryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(filtersParamKey);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  // Server-side search over the fields the backend declares searchable, debounced.
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  const {
    rows,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteEmployeeRecurringChargesQuery({ filters, search: search || undefined });

  const setActiveMutation = useSetEmployeeRecurringChargeActiveMutation();
  const deleteMutation = useDeleteEmployeeRecurringChargeMutation();
  const isMutating = setActiveMutation.isPending || deleteMutation.isPending;
  const canUpdate = useCan(PERMISSIONS.EMPLOYEE_PAY_UPDATE);
  // Their own charge is read-only to the viewer (nobody changes their own pay).
  const viewerUuid = useMe().user?.uuid ?? null;

  const [dialog, setDialog] = useState<{
    open: boolean;
    charge: EmployeeRecurringChargeRow | null;
  }>({ open: false, charge: null });
  const [stopTarget, setStopTarget] = useState<EmployeeRecurringChargeRow | null>(null);

  const handleToggleActive = useCallback(
    (row: EmployeeRecurringChargeRow, isActive: boolean) => {
      setActiveMutation.mutate(
        { chargeUuid: row.uuid, isActive },
        {
          onSuccess: () =>
            showSuccessToast(`Recurring charge ${isActive ? "activated" : "deactivated"}.`),
          onError: (mutationError: unknown) =>
            showApiErrorToast(mutationError, "Couldn't update the recurring charge."),
        },
      );
    },
    [setActiveMutation],
  );

  // The Company column joins only while the page spans several companies.
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () =>
      getEmployeeRecurringChargeColumns({
        isMutating,
        canUpdate,
        viewerUuid,
        onEdit: (charge) => setDialog({ open: true, charge }),
        onToggleActive: handleToggleActive,
        onStop: setStopTarget,
        showCompany,
      }),
    [isMutating, canUpdate, viewerUuid, handleToggleActive, showCompany],
  );

  const handleConfirmStop = async () => {
    if (!stopTarget) return;
    try {
      await deleteMutation.mutateAsync(stopTarget.uuid);
      showSuccessToast("Recurring charge stopped.");
      setStopTarget(null);
    } catch (stopError: unknown) {
      showApiErrorToast(stopError, "Couldn't stop the recurring charge.");
    }
  };

  return (
    <div className={cn("flex min-h-0 flex-col", autoHeight ? "max-h-full" : "flex-1")}>
      <DataGridTable
        autoHeight={autoHeight}
        tableId="employee-recurring-charges"
        toolbarVariant="bar"
        emptyState="No recurring charges for employees yet."
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        showToolbarSort
        /* The left cluster holds `query-config.quick_filters`, and `renderLeft`
           replaces the toolbar's start-aligned Sort. Moving Sort to the right
           cluster keeps both controls. */
        toolbarSortAlign="end"
        flushToolbar
        renderToolbarLeft={() => (
          <div className="flex items-center gap-2">
            <QueryQuickFilter
              config={queryConfig}
              field="is_active"
              rules={rules}
              onChange={setRules}
              options={IS_ACTIVE_OPTIONS}
            />
            <QueryQuickFilters
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              exclude={QUICK_FILTER_EXCLUDE}
            />
          </div>
        )}
        renderToolbarRight={() => (
          <SearchField
            value={searchInput}
            onChange={setSearchInput}
            aria-label="Search employee recurring charges"
            placeholder="Search"
            className="w-[240px]"
          />
        )}
        renderToolbarAfterSettings={
          canUpdate ? (
            <Button className="h-8" onClick={() => setDialog({ open: true, charge: null })}>
              <IconPlus className="mr-1.5 size-4" /> New recurring charge
            </Button>
          ) : undefined
        }
        renderToolbarEnd={
          <QueryFilterButton
            config={queryConfig}
            isLoading={isConfigLoading}
            activeCount={activeFieldCount(rules)}
            open={filtersOpen}
            onOpenChange={setFiltersOpen}
            className={toolbarIconButtonClass}
          />
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isError}
              error={error}
              fallback="Failed to load recurring charges"
              onRetry={() => void refetch()}
              isRetrying={isFetching}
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

      {canUpdate ? (
        <EmployeeRecurringChargeFormDialog
          open={dialog.open}
          onOpenChange={(open) => setDialog((prev) => ({ ...prev, open }))}
          charge={dialog.charge}
        />
      ) : null}

      <ConfirmDialog
        open={stopTarget !== null}
        onOpenChange={(open) => {
          if (!open) setStopTarget(null);
        }}
        title="Stop this recurring charge?"
        description={
          <>
            <span className="font-medium text-label">{stopTarget?.description}</span> will no longer
            be put on <span className="font-medium text-label">{stopTarget?.employeeName}</span>
            &apos;s monthly statements. Charges already on statements stay. This action cannot be
            undone.
          </>
        }
        confirmLabel="Stop"
        pendingLabel="Stopping…"
        isPending={deleteMutation.isPending}
        onConfirm={() => void handleConfirmStop()}
      />
    </div>
  );
}
