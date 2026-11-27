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
import type { FinancialTypeRead } from "@/shared/api/generated/models";
import { accountingFinancialTypesQueryConfig } from "@/shared/api/generated/accounting-financial-types/accounting-financial-types";

import { useInfiniteFinancialTypesQuery } from "../hooks/use-financial-types-query";
import { useDeleteFinancialTypeMutation } from "../hooks/use-financial-type-mutations";
import { getFinancialTypeColumns } from "./financial-types-columns";
import { FinancialTypeFormDialog } from "./financial-type-form-dialog";

/**
 * Financial types catalogue — the vocabulary charge and pay lines pick from.
 * System types ship with the product and are read-only here.
 */
export function FinancialTypesTable() {
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "financial-types",
    accountingFinancialTypesQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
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
  } = useInfiniteFinancialTypesQuery({
    filters,
  });

  const deleteMutation = useDeleteFinancialTypeMutation();

  const [dialog, setDialog] = useState<{ open: boolean; type: FinancialTypeRead | null }>({
    open: false,
    type: null,
  });
  const [deleteTarget, setDeleteTarget] = useState<FinancialTypeRead | null>(null);
  const canCreate = useCan(PERMISSIONS.FINANCIAL_TYPE_CREATE);
  const canUpdate = useCan(PERMISSIONS.FINANCIAL_TYPE_UPDATE);
  const canDelete = useCan(PERMISSIONS.FINANCIAL_TYPE_DELETE);

  const openForm = useCallback(
    (type: FinancialTypeRead | null) => setDialog({ open: true, type }),
    [],
  );

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () =>
      getFinancialTypeColumns({
        isMutating: deleteMutation.isPending,
        canUpdate,
        canDelete,
        onEdit: openForm,
        onDelete: setDeleteTarget,
        showCompany,
      }),
    [deleteMutation.isPending, openForm, canUpdate, canDelete, showCompany],
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.uuid);
      showSuccessToast("Financial type deleted.");
      setDeleteTarget(null);
    } catch (error: unknown) {
      showApiErrorToast(error, "Couldn't delete the financial type.");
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
        tableId="financial-types"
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
              <IconPlus className="mr-1.5 size-4" /> New financial type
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
              fallback="Failed to load financial types"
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

      <FinancialTypeFormDialog
        key={dialog.type?.uuid ?? "create"}
        financialType={dialog.type}
        open={dialog.open}
        onOpenChange={(open) => setDialog((prev) => ({ ...prev, open }))}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete this financial type?"
        description={
          <>
            This removes <span className="font-medium text-label">{deleteTarget?.name ?? ""}</span>{" "}
            from the catalogue. Lines already using it keep their reference.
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

export default React.memo(FinancialTypesTable);
