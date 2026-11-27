"use client";

import React, { useCallback, useMemo, useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  ConfirmDialog,
  showErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
  useShowCompanyColumn,
} from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  mergeFiltersJson,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import type { ContractStatus, DriverContractRead } from "@/shared/api/generated/models";
import { accountingDriverContractsQueryConfig } from "@/shared/api/generated/accounting-driver-contracts/accounting-driver-contracts";

/**
 * Prettier labels for the QueryFilterPanel — any filterable field not listed
 * here falls back to the humanized field name from the runtime query-config.
 */
/** 36px square icon buttons of the design-refresh toolbar (see Drivers/Trucks). */

import { useInfiniteDriverContractsQuery } from "../hooks/use-driver-contracts-query";
import { useDriverOptionsQuery } from "../hooks/use-driver-options-query";
import {
  useDeleteDriverContractMutation,
  useUpdateDriverContractMutation,
} from "../hooks/use-driver-contracts-mutations";
import {
  DRIVER_CONTRACT_STATUS_CONFIG,
  DRIVER_CONTRACT_STATUS_VALUES,
} from "../model/status-config";
import { getDriverContractColumns } from "./driver-contracts-columns";
import { DriverContractFormDialog } from "./driver-contract-form-dialog";

/**
 * A field this board owns through another control, kept out of the toolbar's
 * quick filters — the toolbar's own status Select already writes it.
 * Two controls over one filter contradict each other; it stays available in
 * the panel.
 */
const DRIVER_CONTRACTS_QUICK_FILTER_EXCLUDE = ["status"];

/**
 * Driver contracts list with create/edit/delete and inline AR-style status
 * changes. Reads from `use-driver-contracts-query`; create/edit go through
 * `DriverContractFormDialog`; every write invalidates the list cache so the
 * table refreshes without a page reload.
 */
export function DriverContractsTable() {
  const [status, setStatus] = useState<ContractStatus | "all">("all");

  // ── Filters / URL state ─────────────────────────────────────────────────
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "driver-contracts",
    accountingDriverContractsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const statusFilter = status === "all" ? undefined : JSON.stringify({ status: { $eq: status } });
  const filters = mergeFiltersJson(statusFilter, panelFilters);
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
  } = useInfiniteDriverContractsQuery({
    filters,
  });

  const { options: driverOptions } = useDriverOptionsQuery();
  const driverNameByUuid = useMemo(
    () => new Map(driverOptions.map((d) => [d.uuid, d.name])),
    [driverOptions],
  );

  const updateMutation = useUpdateDriverContractMutation();
  const deleteMutation = useDeleteDriverContractMutation();
  const isMutating = updateMutation.isPending || deleteMutation.isPending;

  const [dialog, setDialog] = useState<{ open: boolean; contract: DriverContractRead | null }>({
    open: false,
    contract: null,
  });
  const [deleteTarget, setDeleteTarget] = useState<DriverContractRead | null>(null);

  const openForm = useCallback(
    (contract: DriverContractRead | null) => setDialog({ open: true, contract }),
    [],
  );

  const handleStatusChange = useCallback(
    (row: DriverContractRead, target: ContractStatus) => {
      updateMutation.mutate(
        { contractUuid: row.uuid, data: { status: target } },
        {
          onSuccess: () =>
            showSuccessToast(`Contract marked ${DRIVER_CONTRACT_STATUS_CONFIG[target].label}.`),
          onError: (error) => showErrorToast(getErrorMessage(error)),
        },
      );
    },
    [updateMutation],
  );

  const canCreate = useCan(PERMISSIONS.DRIVER_CONTRACTS_CREATE);
  const canUpdate = useCan(PERMISSIONS.DRIVER_CONTRACTS_UPDATE);
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () =>
      getDriverContractColumns({
        driverNameByUuid,
        isMutating,
        canUpdate,
        onEdit: openForm,
        onStatusChange: handleStatusChange,
        onDelete: setDeleteTarget,
        showCompany,
      }),
    [driverNameByUuid, isMutating, canUpdate, openForm, handleStatusChange, showCompany],
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.uuid);
      showSuccessToast("Contract deleted.");
      setDeleteTarget(null);
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId="driver-contracts"
        autoHeight
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        // One bar, everything on the right: the status picker, the icon
        // buttons, then the CTA past the table-settings gear — the shell
        // HR > Drivers (Figma 1153:76138) and Fleet > Trucks use.
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        /* Status keeps its own picker rather than living only in the filter
           panel: it is the one cut people make every time they open this list.
           It rides in the right cluster with everything else, at the toolbar's
           own height. The separate Sort button is gone — the column headers
           carry sorting, as on every table on this shell. */
        renderToolbarRight={() => (
          <Select value={status} onValueChange={(v) => setStatus(v as ContractStatus | "all")}>
            <SelectTrigger
              className="h-9 w-44 rounded-[10px] border-line shadow-none"
              aria-label="Filter by status"
            >
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {DRIVER_CONTRACT_STATUS_VALUES.map((option) => (
                <SelectItem key={option} value={option}>
                  {DRIVER_CONTRACT_STATUS_CONFIG[option].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        renderToolbarAfterSettings={
          canCreate ? (
            <Button
              className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
              onClick={() => openForm(null)}
            >
              <Plus className="mr-1.5 size-4" />
              Add contract
            </Button>
          ) : null
        }
        /* `query-config.quick_filters` — the dimensions the backend ranks first
           for this entity. Renders nothing when it declares none. */
        renderToolbarLeft={() => (
          <QueryQuickFilters
            config={queryConfig}
            rules={rules}
            onChange={setRules}
            exclude={DRIVER_CONTRACTS_QUICK_FILTER_EXCLUDE}
          />
        )}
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
              isError={isListError}
              error={listError}
              fallback="Failed to load driver contracts"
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

      <DriverContractFormDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((prev) => ({ ...prev, open }))}
        contract={dialog.contract}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete this contract?"
        description={
          <>
            This removes the contract
            {deleteTarget?.contract_number ? (
              <>
                {" "}
                <span className="font-medium text-foreground">{deleteTarget.contract_number}</span>
              </>
            ) : null}{" "}
            for{" "}
            <span className="font-medium text-foreground">
              {deleteTarget
                ? (driverNameByUuid.get(deleteTarget.driver_uuid) ??
                  deleteTarget.driver_uuid.slice(0, 8))
                : ""}
            </span>
            . This action cannot be undone.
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

export default React.memo(DriverContractsTable);
