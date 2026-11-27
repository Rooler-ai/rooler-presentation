"use client";

import React, { useCallback, useMemo, useState } from "react";

import { Button } from "@/shared/ui/components/button";
import { IconPlus } from "@/shared/ui/icons";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DataGridTable } from "@/shared/ui/data-grid-table";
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
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import type { ChargeTariffRead } from "@/shared/api/generated/models";
import { accountingChargeTariffsChargeTariffsQueryConfig } from "@/shared/api/generated/accounting-charge-tariffs/accounting-charge-tariffs";

import { useInfiniteChargeTariffsQuery } from "../hooks/use-charge-tariffs-query";
import {
  useDeleteChargeTariffMutation,
  useUpdateChargeTariffMutation,
} from "../hooks/use-charge-tariff-mutations";
import { getChargeTariffColumns } from "./charge-tariffs-columns";
import { ChargeTariffFormDialog } from "./charge-tariff-form-dialog";
import { ChargeTariffDetailDialog } from "./charge-tariff-detail-dialog";

export type ChargeTariffsTableProps = {
  /**
   * Distinct `?`-param key for the filter rules. Required when this table
   * shares a route with another `useUrlFilterRules` table (e.g. the
   * Tariffs & Policies tabs) — otherwise both tabs fight over `?filters=`
   * and a rule set for one field list gets replayed against the other's.
   */
  filtersParamKey?: string;
};

/**
 * Charge tariffs — reusable per-contract-type pay templates that enroll
 * drivers onto real recurring charges (`/settings/accounting/charge-tariffs`).
 */
export function ChargeTariffsTable({ filtersParamKey }: ChargeTariffsTableProps = {}) {
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "charge-tariffs",
    accountingChargeTariffsChargeTariffsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(filtersParamKey);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteChargeTariffsQuery({
    filters,
  });

  const deleteMutation = useDeleteChargeTariffMutation();
  const updateMutation = useUpdateChargeTariffMutation();

  const [dialog, setDialog] = useState<{ open: boolean; tariff: ChargeTariffRead | null }>({
    open: false,
    tariff: null,
  });
  const [detailUuid, setDetailUuid] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChargeTariffRead | null>(null);
  const canCreate = useCan(PERMISSIONS.CHARGE_TARIFF_CREATE);
  const canUpdate = useCan(PERMISSIONS.CHARGE_TARIFF_UPDATE);
  const canDelete = useCan(PERMISSIONS.CHARGE_TARIFF_DELETE);

  const openForm = useCallback(
    (tariff: ChargeTariffRead | null) => setDialog({ open: true, tariff }),
    [],
  );

  const handleToggleActive = useCallback(
    (tariff: ChargeTariffRead, isActive: boolean) => {
      updateMutation.mutate(
        { tariffUuid: tariff.uuid, data: { is_active: isActive } },
        {
          onSuccess: () =>
            showSuccessToast(`Charge tariff ${isActive ? "activated" : "deactivated"}.`),
          onError: (error: unknown) =>
            showApiErrorToast(error, "Couldn't update the charge tariff."),
        },
      );
    },
    [updateMutation],
  );

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () =>
      getChargeTariffColumns({
        isMutating: deleteMutation.isPending || updateMutation.isPending,
        canUpdate,
        canDelete,
        onOpen: (row) => setDetailUuid(row.uuid),
        onEdit: openForm,
        onToggleActive: handleToggleActive,
        onDelete: setDeleteTarget,
        showCompany,
      }),
    [
      deleteMutation.isPending,
      updateMutation.isPending,
      canUpdate,
      canDelete,
      openForm,
      handleToggleActive,
      showCompany,
    ],
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.uuid);
      showSuccessToast("Charge tariff retired. Its existing enrollments keep running.");
      setDeleteTarget(null);
    } catch (error: unknown) {
      showApiErrorToast(error, "Couldn't retire the charge tariff.");
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        showToolbarSort
        /* The left cluster now holds `query-config.quick_filters`, and
           `renderLeft` replaces the toolbar's start-aligned Sort. Moving Sort to
           the right cluster keeps both controls. */
        toolbarSortAlign="end"
        tableId="charge-tariffs"
        autoHeight
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        renderToolbarAfterSettings={
          canCreate ? (
            <Button className="h-8" onClick={() => openForm(null)}>
              <IconPlus className="mr-1.5 size-4" /> New charge tariff
            </Button>
          ) : undefined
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
          />
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load charge tariffs"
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

      <ChargeTariffFormDialog
        key={dialog.tariff?.uuid ?? "create"}
        tariff={dialog.tariff}
        open={dialog.open}
        onOpenChange={(open) => setDialog((prev) => ({ ...prev, open }))}
      />

      <ChargeTariffDetailDialog
        tariffUuid={detailUuid}
        open={Boolean(detailUuid)}
        onOpenChange={(open) => !open && setDetailUuid(null)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Retire this charge tariff?"
        description={
          <>
            Removes{" "}
            <span className="font-medium text-label">
              {deleteTarget?.financial_type.name ?? ""}
            </span>
            . Its existing enrollments keep running — this only stops new drivers from being
            enrolled onto it.
          </>
        }
        confirmLabel="Retire"
        pendingLabel="Retiring…"
        isPending={deleteMutation.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}

export default React.memo(ChargeTariffsTable);
