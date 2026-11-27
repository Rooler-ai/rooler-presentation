"use client";

import React, { useCallback, useMemo, useState } from "react";
import type { Table as TanstackTable } from "@/shared/ui/data-grid-table";

import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { TableSort } from "@/shared/ui/table-toolbar";
import { TableViewToggle, useTableViewFlag } from "@/shared/ui/table-view-toggle";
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
import {
  ConfirmDialog,
  SearchField,
  showErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
} from "@/shared/ui";
import { IconPlus } from "@/shared/ui/icons";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { useInfiniteDepartmentsQuery } from "../hooks/use-departments-query";
import { useDepartmentDetailQuery } from "../hooks/use-department-detail-query";
import {
  useDeleteDepartmentMutation,
  useUpdateDepartmentMutation,
} from "../hooks/use-department-mutations";
import { departmentsApi } from "../api/requests";
import { getDepartmentColumns } from "./departments-columns";
import type { VisibleFieldsExposure } from "./visible-fields-cell";
import { DepartmentFormDrawer } from "./department-form-drawer";
import type { DepartmentRead } from "../model/types";

export interface DepartmentsTableProps {
  /**
   * Where the list sits. `administration` (default) — Company Settings →
   * Departments, where departments are managed. `general` — General →
   * Department: the same list to look at — no create button, no Edit / Delete
   * column, status and visible fields shown rather than editable, no toolbar
   * sort — under column settings of its own; the name links to the
   * department's read-only page under General.
   */
  surface?: "administration" | "general";
  /**
   * Alternate body shown when the "Org chart" switch in Table Settings is on.
   * Injected by the route rather than imported here: the chart widget reads
   * `features/departments`, so importing it back would close a
   * `features → widgets → features` cycle that `madge` rejects.
   */
  orgChartView?: React.ReactNode;
}

/**
 * Departments list (Figma 4286:80954). The name links to the department's page —
 * the row itself does not, so a click on the inline status / visible-fields
 * pickers stays on the list; the pencil opens the edit drawer, the trash asks
 * first. Status and visible fields stay editable inline. Filtering is driven by
 * the server `query-config`.
 *
 * With `orgChartView`, Table Settings carries an "Org chart" switch that swaps
 * the body for the structure view. It rides `bodyOverride` rather than
 * replacing the whole table, so the toolbar — and with it the way back —
 * survives the switch.
 */
export function DepartmentsTable({
  surface = "administration",
  orgChartView,
}: DepartmentsTableProps = {}) {
  const manages = surface === "administration";
  const tableId = manages ? "departments" : "general-departments";
  // Server-driven filter schema (cached) + URL-synced active rules.
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "departments",
    departmentsApi.queryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  // Server-side search across the department's searchable fields — debounced, so
  // a request goes out once the typing pauses.
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const serverFilters = useMemo(
    () => rulesToFiltersParam(rules, queryConfig),
    [rules, queryConfig],
  );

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
  } = useInfiniteDepartmentsQuery({
    search,
    filters: serverFilters,
  });

  const updateMutation = useUpdateDepartmentMutation();
  const deleteMutation = useDeleteDepartmentMutation();

  const { enabled: chartEnabled } = useTableViewFlag(tableId, "orgChart");
  const showChart = Boolean(orgChartView) && chartEnabled;

  const canCreate = useCan(PERMISSIONS.DEPARTMENT_CREATE) && manages;
  // General only shows departments: without these the columns render their
  // read-only cells and drop the Edit / Delete column.
  const canUpdate = useCan(PERMISSIONS.DEPARTMENT_UPDATE) && manages;
  const canDelete = useCan(PERMISSIONS.DEPARTMENT_DELETE) && manages;

  const { departmentPageHref, generalDepartmentPageHref } = useEntityDetailUrlOpeners();
  // General links to its own read-only page, never into Administration.
  const departmentHref = useCallback(
    (row: DepartmentRead) =>
      manages ? departmentPageHref(row.uuid) : generalDepartmentPageHref(row.uuid),
    [manages, departmentPageHref, generalDepartmentPageHref],
  );

  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DepartmentRead | null>(null);

  // Edit from the list: the row is a LIST read, and only the detail read carries
  // the include / exclude lists the form edits — fetch it, then open the drawer.
  const [editUuid, setEditUuid] = useState<string | null>(null);
  const { data: editDepartment } = useDepartmentDetailQuery(editUuid);
  const openEdit = useCallback((row: DepartmentRead) => setEditUuid(row.uuid), []);

  const handleConfirmDelete = useCallback(() => {
    if (!deleteTarget) return;
    const { uuid } = deleteTarget;
    deleteMutation.mutate(uuid, {
      onSuccess: () => {
        showSuccessToast("Department deleted.");
        setDeleteTarget(null);
        setEditUuid((current) => (current === uuid ? null : current));
      },
      onError: (err) => showErrorToast(getErrorMessage(err)),
    });
  }, [deleteTarget, deleteMutation]);

  const handleChangeStatus = useCallback(
    (row: DepartmentRead, isActive: boolean) => {
      if (isActive === row.is_active) return;
      updateMutation.mutate(
        { uuid: row.uuid, data: { is_active: isActive } },
        {
          onSuccess: () => showSuccessToast("Department updated."),
          onError: (err) => showErrorToast(getErrorMessage(err)),
        },
      );
    },
    [updateMutation],
  );

  const handleChangeVisibility = useCallback(
    (row: DepartmentRead, exposure: VisibleFieldsExposure) => {
      updateMutation.mutate(
        { uuid: row.uuid, data: exposure },
        {
          onSuccess: () => showSuccessToast("Department updated."),
          onError: (err) => showErrorToast(getErrorMessage(err)),
        },
      );
    },
    [updateMutation],
  );

  const columns = useMemo(
    () =>
      getDepartmentColumns({
        isMutating: false,
        canUpdate,
        canDelete,
        onChangeStatus: handleChangeStatus,
        onChangeVisibility: handleChangeVisibility,
        onEdit: openEdit,
        onDelete: setDeleteTarget,
        departmentHref,
      }),
    [canUpdate, canDelete, handleChangeStatus, handleChangeVisibility, openEdit, departmentHref],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <DataGridTable
        tableId={tableId}
        title="Departments"
        toolbarVariant="bar"
        // The chart is a canvas that fills its container; the table grows with
        // its rows inside the scrolling page.
        autoHeight={!showChart}
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        renderSettingsExtra={
          orgChartView ? (
            <TableViewToggle viewKey={tableId} flag="orgChart" label="Org chart" />
          ) : undefined
        }
        hideTableViewSettings={showChart}
        bodyOverride={showChart ? orgChartView : undefined}
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load departments"
              onRetry={() => void refetchList()}
              isRetrying={isListFetching}
            />
            {/* The chart reads the whole org, not the filtered page — leaving
                the panel open beside it would suggest it narrows the chart. */}
            {showChart ? null : (
              <QueryFilterPanel
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                open={filtersOpen}
              />
            )}
          </>
        }
        /* `query-config.quick_filters` — the dimensions the backend ranks first
           for this entity. Renders nothing when it declares none. */
        renderToolbarLeft={
          showChart
            ? undefined
            : () => <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
        }
        renderToolbarRight={
          showChart
            ? undefined
            : (table: TanstackTable<DepartmentRead>) => (
                <>
                  <SearchField
                    value={searchInput}
                    onChange={setSearchInput}
                    placeholder="Search..."
                    aria-label="Search departments"
                    className="w-[220px]"
                  />
                  {manages ? <TableSort table={table} columns={table.getAllColumns()} /> : null}
                  <QueryFilterButton
                    config={queryConfig}
                    isLoading={isConfigLoading}
                    activeCount={activeFieldCount(rules)}
                    open={filtersOpen}
                    onOpenChange={setFiltersOpen}
                    className={toolbarIconButtonClass}
                  />
                </>
              )
        }
        renderToolbarAfterSettings={
          canCreate ? (
            <Button
              className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
              onClick={() => setCreateOpen(true)}
            >
              <IconPlus className="mr-1.5 size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Create department</span>
              <span className="sm:hidden">Create</span>
            </Button>
          ) : undefined
        }
      />

      {canCreate ? (
        <DepartmentFormDrawer open={createOpen} onOpenChange={setCreateOpen} department={null} />
      ) : null}

      {canUpdate ? (
        <DepartmentFormDrawer
          open={editUuid !== null && Boolean(editDepartment)}
          onOpenChange={(open) => {
            if (!open) setEditUuid(null);
          }}
          department={editDepartment ?? null}
        />
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete this department?"
        description={
          <>
            This removes <span className="font-medium text-foreground">{deleteTarget?.name}</span>.
            Users keep their roles; only the grouping is removed. This action cannot be undone.
          </>
        }
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

export default React.memo(DepartmentsTable);
