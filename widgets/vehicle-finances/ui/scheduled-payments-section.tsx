"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { formatDate, formatMoney } from "@/shared/lib/format";
import { DataGridTable } from "@/shared/ui";
import { DetailPageSection } from "@/shared/ui/detail";
import { Button } from "@/shared/ui/components/button";
import type { VehicleFinancePaymentRead } from "@/shared/api/generated/models";
import { VehicleFinancePaymentStatus } from "@/shared/api/generated/models";

import { useCanEditVehicle } from "../hooks/use-can-edit-vehicle";
import { useFinanceScheduleQuery } from "../hooks/use-finance-schedule-query";
import type { FinanceVehicleKind } from "../hooks/use-vehicle-recurring-charges-query";
import { usePayFinancePaymentMutation } from "../hooks/use-finance-payment-mutations";
import { FinancePaymentStatusBadge } from "./finance-payment-status-badge";
import { PayPaymentDialog } from "./pay-payment-dialog";

const columns = (
  onPay: (payment: VehicleFinancePaymentRead) => void,
  canPay: boolean,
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
    id: "due_date",
    header: "Due date",
    accessorKey: "due_date",
    cell: ({ row }) => <span className="text-sm">{formatDate(row.original.due_date)}</span>,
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
    cell: ({ row }) => (
      <FinancePaymentStatusBadge status={row.original.status} overdue={row.original.is_overdue} />
    ),
    size: 130,
    minSize: 110,
  },
  ...(canPay
    ? [
        {
          id: "actions",
          header: "",
          cell: ({ row }) => (
            <Button type="button" size="sm" variant="outline" onClick={() => onPay(row.original)}>
              Pay
            </Button>
          ),
          size: 90,
          minSize: 80,
          enableSorting: false,
        } satisfies ColumnDef<VehicleFinancePaymentRead>,
      ]
    : []),
];

export interface ScheduledPaymentsSectionProps {
  /** Which vehicle's schedule this is — picks the interim RBAC permission. */
  vehicle: FinanceVehicleKind;
  /** `undefined` while the vehicle's finance record is loading, `null` once resolved to "not financed". */
  financeUuid: string | null | undefined;
}

/**
 * Pending rows of the finance schedule (Figma 1775:126658 for trucks,
 * equivalent frame for trailers). Paid/skipped/cancelled rows live in
 * `PaymentsHistorySection` — same schedule, split client-side by status.
 */
export function ScheduledPaymentsSection({ vehicle, financeUuid }: ScheduledPaymentsSectionProps) {
  const canPay = useCanEditVehicle(vehicle);
  const { data: schedule, isLoading } = useFinanceScheduleQuery(financeUuid);
  const [payTarget, setPayTarget] = useState<VehicleFinancePaymentRead | null>(null);
  const payMutation = usePayFinancePaymentMutation(financeUuid ?? "");

  const rows = useMemo(
    () =>
      (schedule?.payments ?? []).filter((p) => p.status === VehicleFinancePaymentStatus.pending),
    [schedule],
  );

  const tableColumns = useMemo(() => columns(setPayTarget, canPay), [canPay]);

  const progress = schedule?.summary;
  const caption = progress
    ? `${progress.paid_count}/${progress.total_payments} paid${
        progress.overdue_count > 0 ? ` · ${progress.overdue_count} overdue` : ""
      }`
    : undefined;

  return (
    <DetailPageSection
      title="Scheduled payments"
      // A finance schedule is monthly, so two rows showed a fortnight of a
      // multi-year plan — the table scrolled before it said anything. Six is
      // half a year at a glance; past that it still scrolls inside the section.
      maxRows={6}
      action={caption ? <span className="text-sm text-label-secondary">{caption}</span> : null}
    >
      <div className="flex max-h-full min-h-0 flex-col">
        <DataGridTable
          autoHeight
          tableId="vehicle-finance-scheduled-payments"
          columns={tableColumns}
          data={rows}
          getRowId={(row) => row.uuid}
          isLoading={isLoading}
          emptyState={
            financeUuid ? "No scheduled payments." : "No financing on file for this vehicle."
          }
          compactLayout
          renderToolbar={() => null}
        />
      </div>
      {payTarget && financeUuid ? (
        <PayPaymentDialog
          payment={payTarget}
          open
          onOpenChange={(open) => {
            if (!open) setPayTarget(null);
          }}
          onPay={payMutation.mutateAsync}
          isPending={payMutation.isPending}
        />
      ) : null}
    </DetailPageSection>
  );
}
