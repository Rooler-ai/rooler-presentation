"use client";

import React, { useCallback, useMemo, useState } from "react";

import { Button } from "@/shared/ui/components/button";
import { IconPlus } from "@/shared/ui/icons";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { cn } from "@/shared/lib/cn";
import {
  ConfirmDialog,
  showApiErrorToast,
  showSuccessToast,
  useShowCompanyColumn,
} from "@/shared/ui";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilter,
  QueryQuickFilters,
  activeFieldCount,
  mergeFiltersJson,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { accountingApV2RecurringChargesQueryConfig } from "@/shared/api/generated/accounting-—-ap-v2-recurring-charges/accounting-—-ap-v2-recurring-charges";

import {
  useInfiniteRecurringChargesQuery,
  useRecurringChargesByTargetQuery,
} from "../hooks/use-recurring-charges-query";
import {
  useDeleteRecurringChargeMutation,
  useSetRecurringChargeActiveMutation,
} from "../hooks/use-recurring-charge-mutations";
import type { RecurringChargeRow, RecurringChargeTargetKind } from "../model/recurring-charge";
import { getRecurringChargeColumns } from "./recurring-charges-columns";
import { RecurringChargeFormDialog } from "./recurring-charge-form-dialog";

/**
 * `is_active` is pinned as the toolbar's first quick filter (with Active /
 * Inactive wording) regardless of where the backend ranks it, so it is kept
 * out of the config-driven row — two controls over one filter would fight.
 * It stays available in the panel like any other field.
 */
const RECURRING_CHARGES_QUICK_FILTER_EXCLUDE = ["is_active"];

const IS_ACTIVE_OPTIONS = [
  { value: "true", label: "Active" },
  { value: "false", label: "Inactive" },
];

const TARGET_KIND_LABELS: Record<RecurringChargeTargetKind, string> = {
  driver: "driver",
  truck: "truck",
  trailer: "trailer",
};

export interface RecurringChargesTableProps {
  /** Scope the list to a single driver (the driver detail page's Accounting tab). */
  driverUuid?: string;
  /**
   * Scope the list to every charge of one target kind — the Settings
   * recurring-charges page's Driver/Truck/Trailer tabs. Ignored when
   * `driverUuid` is set (a single-driver scope always wins). Also picks
   * which unpinned picker the "New" dialog shows.
   */
  targetKind?: RecurringChargeTargetKind;
  /**
   * Query-param the filter panel reads/writes. Override when more than one
   * filterable table shares a route, so their `?filters=` state does not collide.
   */
  filtersParamKey?: string;
  /**
   * Drop the toolbar — sort, the state quick filter, filters and the
   * New-deduction CTA — leaving a bare table. For hosts that embed the list as
   * one titled section among several (the driver detail page's Accounting tab).
   * Row-level Edit / Activate / Delete stay available.
   */
  hideToolbar?: boolean;
  /**
   * Size the grid to its rows instead of filling the host's height — few rows
   * then leave the space below them free. It still shrinks and scrolls once the
   * rows exceed a height the host caps.
   */
  autoHeight?: boolean;
}

/**
 * Recurring deductions list with create/edit/delete + pause/resume/cancel. Read
 * path stays in `use-recurring-charges-query`; writes live in
 * `use-recurring-charge-mutations`; the form is `recurring-charge-form-dialog`.
 */
export function RecurringChargesTable({
  driverUuid,
  targetKind,
  filtersParamKey,
  hideToolbar = false,
  autoHeight = false,
}: RecurringChargesTableProps = {}) {
  // ── Filters / URL state ─────────────────────────────────────────────────
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "ap-recurring-charges",
    accountingApV2RecurringChargesQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(filtersParamKey);
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  // The driver clause is the caller's scope, not a user filter — it goes
  // first so a panel rule on `driver.uuid` would still win the merge.
  const driverFilter = driverUuid
    ? JSON.stringify({ "driver.uuid": { $eq: driverUuid } })
    : undefined;
  const filters = mergeFiltersJson(driverFilter, panelFilters);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  // A target-kind tab (Settings' Driver/Truck/Trailer tabs) with no single
  // driver pinned drains and filters client-side instead — see
  // `useRecurringChargesByTargetQuery` for why this can't be a server filter.
  const isTargetScoped = Boolean(targetKind) && !driverUuid;

  const paginated = useInfiniteRecurringChargesQuery({ filters }, { enabled: !isTargetScoped });
  const targetScoped = useRecurringChargesByTargetQuery(isTargetScoped ? targetKind : undefined, {
    filters,
  });

  const source = isTargetScoped ? targetScoped : paginated;
  const { rows, isLoading } = source;
  const hasNextPage = isTargetScoped ? false : paginated.hasNextPage;
  const fetchNextPage = isTargetScoped ? () => {} : paginated.fetchNextPage;
  const isFetchingNextPage = isTargetScoped ? false : paginated.isFetchingNextPage;

  const setActiveMutation = useSetRecurringChargeActiveMutation();
  const deleteMutation = useDeleteRecurringChargeMutation();
  const isMutating = setActiveMutation.isPending || deleteMutation.isPending;
  const canCreate = useCan(PERMISSIONS.AP_PAYROLL_CREATE);
  const canUpdate = useCan(PERMISSIONS.AP_PAYROLL_UPDATE);
  const canDelete = useCan(PERMISSIONS.AP_PAYROLL_DELETE);

  const [dialog, setDialog] = useState<{ open: boolean; deduction: RecurringChargeRow | null }>({
    open: false,
    deduction: null,
  });
  const [deleteTarget, setDeleteTarget] = useState<RecurringChargeRow | null>(null);

  const handleToggleActive = useCallback(
    (row: RecurringChargeRow, isActive: boolean) => {
      setActiveMutation.mutate(
        { recUuid: row.uuid, isActive },
        {
          onSuccess: () =>
            showSuccessToast(`Recurring charge ${isActive ? "activated" : "deactivated"}.`),
          onError: (error: unknown) =>
            showApiErrorToast(error, "Couldn't update the recurring charge."),
        },
      );
    },
    [setActiveMutation],
  );

  // The Company column joins only while the page spans several companies.
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(() => {
    const all = getRecurringChargeColumns({
      isMutating,
      canUpdate,
      canDelete,
      onEdit: (deduction) => setDialog({ open: true, deduction }),
      onToggleActive: handleToggleActive,
      onDelete: setDeleteTarget,
      showCompany,
    });
    // Scoped to one driver → the Target column repeats the page's subject.
    return driverUuid ? all.filter((column) => column.id !== "target") : all;
  }, [isMutating, canUpdate, canDelete, handleToggleActive, driverUuid, showCompany]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.uuid);
      showSuccessToast("Recurring deduction deleted.");
      setDeleteTarget(null);
    } catch (error: unknown) {
      showApiErrorToast(error, "Couldn't delete the recurring charge.");
    }
  };

  return (
    <div className={cn("flex min-h-0 flex-col", autoHeight ? "max-h-full" : "flex-1")}>
      <DataGridTable
        autoHeight={autoHeight}
        tableId="ap-recurring-charges"
        emptyState={
          driverUuid
            ? "No recurring charges for this driver."
            : targetKind
              ? `No recurring charges target a ${TARGET_KIND_LABELS[targetKind]} yet.`
              : undefined
        }
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        showToolbarSort
        /* The left cluster now holds `query-config.quick_filters`, and
           `renderLeft` replaces the toolbar's start-aligned Sort. Moving Sort to
           the right cluster keeps both controls. */
        toolbarSortAlign="end"
        flushToolbar
        // Without a toolbar the grid's default top margin is dead space that
        // would eat into a host-constrained height.
        compactLayout={hideToolbar}
        renderToolbar={hideToolbar ? () => null : undefined}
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
              exclude={RECURRING_CHARGES_QUICK_FILTER_EXCLUDE}
            />
          </div>
        )}
        renderToolbarAfterSettings={
          canCreate ? (
            <Button className="h-8" onClick={() => setDialog({ open: true, deduction: null })}>
              <IconPlus className="mr-1.5 size-4" /> New{" "}
              {targetKind && targetKind !== "driver" ? "recurring charge" : "recurring deduction"}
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
          />
        }
        renderBeforeBody={
          hideToolbar ? null : (
            <>
              <QueryFilterError
                isError={source.isError}
                error={source.error}
                fallback="Failed to load recurring charges"
                onRetry={() => void source.refetch()}
                isRetrying={source.isFetching}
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

      <RecurringChargeFormDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((prev) => ({ ...prev, open }))}
        deduction={dialog.deduction}
        driverUuid={driverUuid}
        targetKind={targetKind}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete this recurring deduction?"
        description={
          <>
            This removes <span className="font-medium text-label">{deleteTarget?.description}</span>
            . It won&apos;t seed deductions on future settlements. This action cannot be undone.
          </>
        }
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}

export default React.memo(RecurringChargesTable);
