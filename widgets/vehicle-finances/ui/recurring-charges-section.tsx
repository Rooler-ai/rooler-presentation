"use client";

import { useCallback, useMemo, useState } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import {
  RecurringChargeFormDialog,
  useDeleteRecurringChargeMutation,
  useSetRecurringChargeActiveMutation,
  type RecurringChargeRow,
} from "@/features/accounting/recurring-charges";
import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { formatDate, formatMoney, titleCase } from "@/shared/lib/format";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import {
  ConfirmDialog,
  DataGridTable,
  StatusBadge,
  showErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { DetailPageSection } from "@/shared/ui/detail";
import { IconDotsVertical } from "@/shared/ui/icons";

import {
  useVehicleRecurringChargesQuery,
  type FinanceVehicleKind,
} from "../hooks/use-vehicle-recurring-charges-query";
import { RecurringChargePaymentsDialog } from "./recurring-charge-payments-dialog";

const columns = (
  onEdit: (row: RecurringChargeRow) => void,
  onToggleActive: (row: RecurringChargeRow) => void,
  onDelete: (row: RecurringChargeRow) => void,
  onViewPayments: (row: RecurringChargeRow) => void,
  can: { update: boolean; delete: boolean },
): ColumnDef<RecurringChargeRow>[] => [
  {
    id: "financial_type_name",
    header: "Type",
    accessorKey: "financial_type_name",
    cell: ({ row }) => (
      <span className="text-sm font-medium">{row.original.financial_type_name}</span>
    ),
    size: 180,
    minSize: 140,
  },
  {
    id: "amount",
    header: "Amount",
    accessorKey: "amount",
    cell: ({ row }) => (
      <span className="text-sm font-medium tabular-nums">{formatMoney(row.original.amount)}</span>
    ),
    size: 120,
    minSize: 100,
  },
  {
    id: "frequency",
    header: "Frequency",
    accessorKey: "frequency",
    cell: ({ row }) => <span className="text-sm">{titleCase(row.original.frequency)}</span>,
    size: 130,
    minSize: 110,
  },
  {
    id: "is_active",
    header: "Status",
    accessorKey: "is_active",
    cell: ({ row }) =>
      row.original.is_active ? (
        <StatusBadge label="Active" color="#059669" />
      ) : (
        <StatusBadge label="Inactive" color="#64748b" />
      ),
    size: 110,
    minSize: 100,
  },
  {
    id: "effective_from",
    header: "Effective from",
    accessorKey: "effective_from",
    cell: ({ row }) => (
      <span className="text-sm text-label-secondary">
        {formatDate(row.original.effective_from)}
      </span>
    ),
    size: 140,
    minSize: 120,
  },
  {
    id: "actions",
    header: "",
    cell: ({ row }) => (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-label-secondary"
              aria-label="Row actions"
            >
              <IconDotsVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem onSelect={() => onViewPayments(row.original)}>
              View payments
            </DropdownMenuItem>
            {can.update ? (
              <>
                <DropdownMenuItem onSelect={() => onEdit(row.original)}>Edit</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onToggleActive(row.original)}>
                  {row.original.is_active ? "Deactivate" : "Activate"}
                </DropdownMenuItem>
              </>
            ) : null}
            {can.delete ? (
              <DropdownMenuItem
                className="text-status-red focus:text-status-red"
                onSelect={() => onDelete(row.original)}
              >
                Delete
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    ),
    size: 56,
    minSize: 56,
    enableSorting: false,
  },
];

export interface RecurringChargesSectionProps {
  vehicle: FinanceVehicleKind;
  vehicleUuid: string | undefined;
}

/**
 * Recurring charges targeting this vehicle (registration fees, lease
 * add-ons…) — company-paid, so they land as scheduled payments rather than a
 * driver's payroll deduction. New/Edit reuse the AP feature's
 * `RecurringChargeFormDialog` pinned to this vehicle.
 */
export function RecurringChargesSection({ vehicle, vehicleUuid }: RecurringChargesSectionProps) {
  const { rows, isLoading } = useVehicleRecurringChargesQuery(vehicle, vehicleUuid);
  const [dialog, setDialog] = useState<{ open: boolean; charge: RecurringChargeRow | null }>({
    open: false,
    charge: null,
  });
  const [deleteTarget, setDeleteTarget] = useState<RecurringChargeRow | null>(null);
  const [paymentsTarget, setPaymentsTarget] = useState<RecurringChargeRow | null>(null);
  const deleteMutation = useDeleteRecurringChargeMutation();
  const setActiveMutation = useSetRecurringChargeActiveMutation();
  const canCreate = useCan(PERMISSIONS.AP_PAYROLL_CREATE);
  const canUpdate = useCan(PERMISSIONS.AP_PAYROLL_UPDATE);
  const canDelete = useCan(PERMISSIONS.AP_PAYROLL_DELETE);

  const handleToggleActive = useCallback(
    (row: RecurringChargeRow) => {
      setActiveMutation.mutate(
        { recUuid: row.uuid, isActive: !row.is_active },
        {
          onSuccess: () =>
            showSuccessToast(row.is_active ? "Charge deactivated." : "Charge activated."),
          onError: (error: unknown) => showErrorToast(getErrorMessage(error)),
        },
      );
    },
    [setActiveMutation],
  );

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.uuid);
      showSuccessToast("Recurring charge deleted.");
      setDeleteTarget(null);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const tableColumns = useMemo(
    () =>
      columns(
        (row) => setDialog({ open: true, charge: row }),
        handleToggleActive,
        setDeleteTarget,
        setPaymentsTarget,
        { update: canUpdate, delete: canDelete },
      ),
    [handleToggleActive, canUpdate, canDelete],
  );

  return (
    <DetailPageSection
      title="Recurring charges"
      // Matches Scheduled payments above it: the two read as a pair, and a
      // shorter frame here made the column look like it had lost a row.
      maxRows={6}
      action={
        vehicleUuid && canCreate ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setDialog({ open: true, charge: null })}
          >
            New charge
          </Button>
        ) : null
      }
    >
      <div className="flex max-h-full min-h-0 flex-col">
        <DataGridTable
          autoHeight
          tableId={`vehicle-finance-recurring-charges-${vehicle}`}
          columns={tableColumns}
          data={rows}
          getRowId={(row) => row.uuid}
          isLoading={isLoading}
          emptyState="No recurring charges on this vehicle."
          compactLayout
          renderToolbar={() => null}
        />
      </div>

      {vehicleUuid ? (
        <RecurringChargeFormDialog
          open={dialog.open}
          onOpenChange={(open) => setDialog((prev) => ({ ...prev, open }))}
          deduction={dialog.charge}
          truckUuid={vehicle === "truck" ? vehicleUuid : undefined}
          trailerUuid={vehicle === "trailer" ? vehicleUuid : undefined}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete this recurring charge?"
        description="Removes it going forward. Payments already scheduled or paid from it are untouched."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={() => void handleDelete()}
      />

      {paymentsTarget ? (
        <RecurringChargePaymentsDialog
          recUuid={paymentsTarget.uuid}
          chargeLabel={paymentsTarget.financial_type_name}
          open
          onOpenChange={(open) => {
            if (!open) setPaymentsTarget(null);
          }}
        />
      ) : null}
    </DetailPageSection>
  );
}
