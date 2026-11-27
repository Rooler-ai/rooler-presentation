"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { getErrorMessage } from "@/shared/lib/errors";
import { formatDate, formatMoney } from "@/shared/lib/format";
import { ConfirmDialog, DataGridTable, showErrorToast, showSuccessToast } from "@/shared/ui";
import { DetailPageSection } from "@/shared/ui/detail";
import { Button } from "@/shared/ui/components/button";
import type { VehicleFinancePaymentRead } from "@/shared/api/generated/models";
import { VehicleFinancePaymentStatus } from "@/shared/api/generated/models";

import { useCanEditVehicle } from "../hooks/use-can-edit-vehicle";
import { useFinanceScheduleQuery } from "../hooks/use-finance-schedule-query";
import type { FinanceVehicleKind } from "../hooks/use-vehicle-recurring-charges-query";
import { useUnpayFinancePaymentMutation } from "../hooks/use-finance-payment-mutations";
import { FinancePaymentStatusBadge } from "./finance-payment-status-badge";

const columns = (
  onUnpay: (payment: VehicleFinancePaymentRead) => void,
  canUnpay: boolean,
): ColumnDef<VehicleFinancePaymentRead>[] => [
  {
    id: "payment_number",
    header: "Payment #",
    accessorKey: "payment_number",
    cell: ({ row }) => <span className="text-sm font-medium">{row.original.payment_number}</span>,
    size: 110,
    minSize: 90,
  },
  {
    id: "paid_on",
    header: "Date",
    accessorKey: "paid_on",
    cell: ({ row }) => (
      <span className="text-sm">{formatDate(row.original.paid_on ?? row.original.due_date)}</span>
    ),
    size: 140,
    minSize: 120,
  },
  {
    id: "amount",
    header: "Amount",
    accessorKey: "amount",
    cell: ({ row }) => (
      <span className="text-sm font-medium tabular-nums">{formatMoney(row.original.amount)}</span>
    ),
    size: 130,
    minSize: 110,
  },
  {
    id: "status",
    header: "Status",
    accessorKey: "status",
    cell: ({ row }) => <FinancePaymentStatusBadge status={row.original.status} />,
    size: 120,
    minSize: 100,
  },
  {
    id: "reference_number",
    header: "Reference",
    accessorKey: "reference_number",
    cell: ({ row }) => (
      <span className="text-sm text-label-secondary">{row.original.reference_number ?? "—"}</span>
    ),
    size: 150,
    minSize: 120,
  },
  {
    id: "actions",
    header: "",
    cell: ({ row }) =>
      row.original.status === VehicleFinancePaymentStatus.paid && canUnpay ? (
        <Button type="button" size="sm" variant="outline" onClick={() => onUnpay(row.original)}>
          Unpay
        </Button>
      ) : null,
    size: 100,
    minSize: 90,
    enableSorting: false,
  },
];

export interface PaymentsHistorySectionProps {
  /** Which vehicle's schedule this is — picks the interim RBAC permission. */
  vehicle: FinanceVehicleKind;
  /** `undefined` while the vehicle's finance record is loading, `null` once resolved to "not financed". */
  financeUuid: string | null | undefined;
}

/** Paid/skipped/cancelled rows of the finance schedule, newest first. */
export function PaymentsHistorySection({ vehicle, financeUuid }: PaymentsHistorySectionProps) {
  const canUnpay = useCanEditVehicle(vehicle);
  const { data: schedule, isLoading } = useFinanceScheduleQuery(financeUuid);
  const [unpayTarget, setUnpayTarget] = useState<VehicleFinancePaymentRead | null>(null);
  const unpayMutation = useUnpayFinancePaymentMutation(financeUuid ?? "");

  const rows = useMemo(
    () =>
      (schedule?.payments ?? [])
        .filter((p) => p.status !== VehicleFinancePaymentStatus.pending)
        .sort((a, b) => (b.paid_on ?? b.due_date).localeCompare(a.paid_on ?? a.due_date)),
    [schedule],
  );

  const tableColumns = useMemo(() => columns(setUnpayTarget, canUnpay), [canUnpay]);

  const handleUnpay = async () => {
    if (!unpayTarget) return;
    try {
      await unpayMutation.mutateAsync(unpayTarget.uuid);
      showSuccessToast("Payment reverted to pending.");
      setUnpayTarget(null);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    // Deepest of the three: history only grows, and it is the table people
    // scroll back through rather than glance at.
    <DetailPageSection title="Payments history" maxRows={8}>
      <div className="flex max-h-full min-h-0 flex-col">
        <DataGridTable
          autoHeight
          tableId="vehicle-finance-payments-history"
          columns={tableColumns}
          data={rows}
          getRowId={(row) => row.uuid}
          isLoading={isLoading}
          emptyState={
            financeUuid ? "No payment history yet." : "No financing on file for this vehicle."
          }
          compactLayout
          renderToolbar={() => null}
        />
      </div>
      <ConfirmDialog
        open={Boolean(unpayTarget)}
        onOpenChange={(open) => {
          if (!open) setUnpayTarget(null);
        }}
        title={`Unpay payment #${unpayTarget?.payment_number ?? ""}?`}
        description="Removes its ledger entry and returns the row to pending. The lender's own records are unaffected."
        confirmLabel="Unpay"
        pendingLabel="Unpaying…"
        isPending={unpayMutation.isPending}
        onConfirm={() => void handleUnpay()}
      />
    </DetailPageSection>
  );
}
