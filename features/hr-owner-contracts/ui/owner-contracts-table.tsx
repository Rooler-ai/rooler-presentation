"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { OwnerContractRead } from "@/shared/api/generated/models";
import { accountingOwnerContractsQueryConfig } from "@/shared/api/generated/accounting-owner-contracts/accounting-owner-contracts";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import {
  ConfirmDialog,
  companyColumn,
  showErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
  useShowCompanyColumn,
} from "@/shared/ui";
import { PERMISSIONS, useCan } from "@/shared/rbac";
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
import { IconEdit02, IconTrash01 } from "@/shared/ui/icons";

import { useDeleteOwnerContractMutation } from "../hooks/use-owner-contracts-mutations";
import { useInfiniteOwnerContractsQuery } from "../hooks/use-owner-contracts-query";
import {
  OWNER_CONTRACT_STATUS_ACCENTS,
  OWNER_CONTRACT_STATUS_LABELS,
  PAY_BASE_LABELS,
} from "../model/labels";
import { OwnerContractFormDialog } from "./owner-contract-form-dialog";

/** 36px square icon buttons of the design-refresh toolbar (see Drivers/Trucks). */

const dash = (value: string | null | undefined): string =>
  value && value.trim() !== "" ? value : "—";

const getColumns = (actions: {
  onEdit: (contract: OwnerContractRead) => void;
  onDelete: (contract: OwnerContractRead) => void;
  canUpdate: boolean;
  canDelete: boolean;
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}): ColumnDef<OwnerContractRead>[] => [
  {
    id: "contract_number",
    accessorKey: "contract_number",
    header: "Contract #",
    cell: ({ row }) => (
      <span className="text-sm font-medium">{dash(row.original.contract_number)}</span>
    ),
    size: 140,
    minSize: 110,
  },
  ...(actions.showCompany ? [companyColumn<OwnerContractRead>((row) => row.company)] : []),
  {
    id: "vendor",
    header: "Owner",
    cell: ({ row }) => <span className="text-sm font-medium">{row.original.vendor.name}</span>,
    size: 220,
    minSize: 160,
  },
  {
    id: "vehicle",
    header: "Vehicle",
    cell: ({ row }) => {
      const [first, ...rest] = row.original.vehicles;
      if (!first) return <span className="text-sm text-label-tertiary">—</span>;
      return (
        <div className="flex min-w-0 flex-col">
          <span className="text-sm font-medium">
            {first.number}
            {rest.length > 0 ? ` +${rest.length}` : ""}
          </span>
          <span className="text-xs text-label-tertiary capitalize">{first.kind}</span>
        </div>
      );
    },
    size: 140,
    minSize: 110,
  },
  {
    id: "share",
    accessorKey: "share_percentage",
    header: "Owner share",
    cell: ({ row }) => (
      <span className="text-sm font-medium tabular-nums">
        {Number(row.original.share_percentage).toLocaleString("en-US", {
          maximumFractionDigits: 2,
        })}
        %
      </span>
    ),
    size: 120,
    minSize: 100,
  },
  {
    id: "pay_base",
    accessorKey: "driver_pay_base",
    header: "Driver pay base",
    cell: ({ row }) => (
      <span className="text-sm">{PAY_BASE_LABELS[row.original.driver_pay_base]}</span>
    ),
    size: 140,
    minSize: 120,
  },
  {
    id: "status",
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <span
        className={cn(
          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
          OWNER_CONTRACT_STATUS_ACCENTS[row.original.status],
        )}
      >
        {OWNER_CONTRACT_STATUS_LABELS[row.original.status]}
      </span>
    ),
    size: 120,
    minSize: 100,
  },
  {
    id: "period",
    header: "Period",
    cell: ({ row }) => {
      const start = row.original.contract_start_date;
      const end = row.original.contract_end_date;
      if (!start && !end) return <span className="text-sm text-label-tertiary">—</span>;
      return (
        <span className="text-sm">
          {start ? formatDate(start) : "—"} – {end ? formatDate(end) : "open"}
        </span>
      );
    },
    size: 200,
    minSize: 160,
  },
  {
    id: "actions",
    header: "",
    enableHiding: false,
    cell: ({ row }) => (
      <div className="flex items-center gap-1">
        {actions.canUpdate ? (
          <button
            type="button"
            aria-label="Edit contract"
            onClick={() => actions.onEdit(row.original)}
            className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-label-tertiary hover:text-label"
          >
            <IconEdit02 className="size-4" aria-hidden />
          </button>
        ) : null}
        {actions.canDelete ? (
          <button
            type="button"
            aria-label="Delete contract"
            onClick={() => actions.onDelete(row.original)}
            className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-label-tertiary hover:text-destructive"
          >
            <IconTrash01 className="size-4" aria-hidden />
          </button>
        ) : null}
      </div>
    ),
    size: 90,
    minSize: 90,
  },
];

/**
 * Owner contracts list (the vendor owning a vehicle and their share of its
 * gross) — the second half of the Contracts page beside driver contracts.
 * Create/edit via `OwnerContractFormDialog`; delete is confirmed first.
 */
export function OwnerContractsTable() {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<OwnerContractRead | null>(null);
  const [deleting, setDeleting] = useState<OwnerContractRead | null>(null);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "owner-contracts",
    accountingOwnerContractsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules("owner_contract_filters");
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
  } = useInfiniteOwnerContractsQuery({ filters });

  const deleteMutation = useDeleteOwnerContractMutation();

  const canCreate = useCan(PERMISSIONS.OWNER_CONTRACTS_CREATE);
  const canUpdate = useCan(PERMISSIONS.OWNER_CONTRACTS_UPDATE);
  const canDelete = useCan(PERMISSIONS.OWNER_CONTRACTS_DELETE);

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () =>
      getColumns({
        onEdit: (contract) => {
          setEditing(contract);
          setFormOpen(true);
        },
        onDelete: setDeleting,
        canUpdate,
        canDelete,
        showCompany,
      }),
    [canUpdate, canDelete, showCompany],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId="owner-contracts"
        autoHeight
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        // Same bar as the Driver contracts tab beside it, and as HR > Drivers.
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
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
            className={toolbarIconButtonClass}
          />
        }
        renderToolbarAfterSettings={
          canCreate ? (
            <Button
              className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="mr-1.5 size-4" />
              Add owner contract
            </Button>
          ) : null
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load owner contracts"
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
        emptyState={
          <p className="py-8 text-center text-sm text-label-tertiary">
            No owner contracts yet — create one to route a vehicle&apos;s share to its owner.
          </p>
        }
      />

      <OwnerContractFormDialog open={formOpen} onOpenChange={setFormOpen} contract={editing} />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={
          <>
            Delete owner contract{deleting?.contract_number ? ` ${deleting.contract_number}` : ""}?
          </>
        }
        description="The contract is removed immediately — the vehicle's gross stops routing to this owner."
        confirmLabel="Delete"
        variant="default"
        onConfirm={() => {
          if (!deleting) return;
          deleteMutation.mutate(deleting.uuid, {
            onSuccess: () => showSuccessToast("Owner contract deleted."),
            onError: (error) =>
              showErrorToast(getApiErrorMessage(error, "Failed to delete the contract")),
          });
          setDeleting(null);
        }}
      />
    </div>
  );
}
