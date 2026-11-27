"use client";

import { useMemo, useState } from "react";

import { logger } from "@/shared/lib";
import {
  ConfirmDialog,
  DataGridTable,
  ScopedLink,
  StatusBadge,
  TruncatedText,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { RowActionButtons, type ColumnDef } from "@/shared/ui/data-grid-table";
import { IconLink03 } from "@/shared/ui/icons";

import {
  useUnlinkWorkOrderBillMutation,
  useWorkOrderBillsQuery,
} from "../../../hooks/use-work-order-bills";
import { formatWoDate, formatWoMoney } from "../../../lib/formatters";
import { billLinkLabel, billStatusPresentation } from "../../../model/payments";
import { WorkOrderBillReadLink, type WorkOrderBillRead } from "../../../model/types";

/** A blank cell, the way the app's other tables draw it. */
const BLANK = <span className="text-muted-foreground">—</span>;

const billPeriod = (start: string | null | undefined, end: string | null | undefined) => {
  if (!start && !end) return null;
  if (start && end) return `${formatWoDate(start)} – ${formatWoDate(end)}`;
  return formatWoDate(start ?? end);
};

/**
 * The Bills table (BAC-522): the shop bills linked to the work order first (a
 * work order can carry several — a supplemental invoice, a statement covering
 * several work orders), then the bills its vendor shares landed on
 * (`share_amount` = this work order's part). A bill opens its page for whoever
 * may read bills; a linked shop bill can be unlinked by whoever may update the
 * work order.
 */
export function WorkOrderBillsTable({
  workOrderUuid,
  canUpdate,
  canReadBills,
}: {
  workOrderUuid: string;
  canUpdate: boolean;
  canReadBills: boolean;
}) {
  const { data: bills = [], isLoading, isError } = useWorkOrderBillsQuery(workOrderUuid);
  const unlinkBill = useUnlinkWorkOrderBillMutation(workOrderUuid);
  const [unlinkTarget, setUnlinkTarget] = useState<WorkOrderBillRead | null>(null);

  const columns = useMemo<ColumnDef<WorkOrderBillRead>[]>(
    () => [
      {
        id: "bill",
        accessorKey: "reference_number",
        header: () => <span>Bill</span>,
        cell: ({ row }) => {
          const bill = row.original;
          const label = bill.reference_number?.trim() || "Bill";
          return canReadBills && bill.bills_batch_uuid ? (
            <ScopedLink
              href={`/accounting/bills/${bill.bills_batch_uuid}/${bill.uuid}`}
              className="truncate font-medium hover:underline"
            >
              {label}
            </ScopedLink>
          ) : (
            <span className="truncate font-medium">{label}</span>
          );
        },
        size: 170,
        minSize: 130,
      },
      {
        id: "kind",
        accessorKey: "link",
        header: () => <span>Kind</span>,
        cell: ({ row }) => <span>{billLinkLabel(row.original.link)}</span>,
        size: 130,
        minSize: 110,
      },
      {
        id: "vendor",
        header: () => <span>Vendor</span>,
        cell: ({ row }) =>
          row.original.vendor?.name ? (
            <TruncatedText>{row.original.vendor.name}</TruncatedText>
          ) : (
            BLANK
          ),
        size: 180,
        minSize: 130,
        meta: { grow: true },
      },
      {
        id: "status",
        accessorKey: "status",
        header: () => <span>Status</span>,
        cell: ({ row }) => {
          const status = billStatusPresentation(row.original.status);
          return <StatusBadge label={status.label} color={status.color} />;
        },
        size: 120,
        minSize: 100,
      },
      {
        id: "bill_date",
        accessorKey: "bill_date",
        header: () => <span>Bill date</span>,
        cell: ({ row }) => <span>{formatWoDate(row.original.bill_date)}</span>,
        size: 130,
        minSize: 110,
      },
      {
        id: "period",
        header: () => <span>Period</span>,
        cell: ({ row }) => {
          const period = billPeriod(row.original.period_start, row.original.period_end);
          return period ? <span className="truncate">{period}</span> : BLANK;
        },
        size: 220,
        minSize: 160,
      },
      {
        id: "share",
        accessorKey: "share_amount",
        header: () => <span>Share</span>,
        cell: ({ row }) =>
          row.original.share_amount ? (
            <span className="tabular-nums">{formatWoMoney(row.original.share_amount)}</span>
          ) : (
            BLANK
          ),
        size: 120,
        minSize: 100,
      },
      {
        id: "total",
        accessorKey: "total_net",
        header: () => <span>Total</span>,
        cell: ({ row }) => (
          <span className="tabular-nums">{formatWoMoney(row.original.total_net)}</span>
        ),
        size: 130,
        minSize: 100,
      },
    ],
    [canReadBills],
  );

  const handleConfirmUnlink = async () => {
    if (!unlinkTarget) return;
    try {
      await unlinkBill.mutateAsync(unlinkTarget.uuid);
      showSuccessToast("Bill unlinked.");
      setUnlinkTarget(null);
    } catch (error) {
      logger.captureException(error, { source: "work-orders/bills/unlink" });
      showApiErrorToast(error, "Couldn't unlink the bill.");
    }
  };

  if (isError) {
    return (
      <p className="rounded-xl border border-line p-6 text-center text-sm text-muted-foreground">
        Couldn&apos;t load the bills. Try reloading the page.
      </p>
    );
  }

  return (
    <>
      <DataGridTable
        tableId="work-order-bills"
        columns={columns}
        data={bills}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        renderToolbar={() => null}
        compactLayout
        autoHeight
        virtualized={false}
        estimatedRowHeight={44}
        enableUserColumnPinLeft={false}
        enableUserColumnPinRight={false}
        emptyState="No bills yet."
        renderRowActions={
          canUpdate
            ? (row: WorkOrderBillRead) =>
                // Only a linked shop bill is the work order's to unlink; a
                // vendor-share bill belongs to the vendor's compensation.
                row.link === WorkOrderBillReadLink.work_order ? (
                  <RowActionButtons
                    actions={[
                      {
                        label: "Unlink",
                        icon: <IconLink03 className="size-4" />,
                        onSelect: () => setUnlinkTarget(row),
                        destructive: true,
                        disabled: unlinkBill.isPending,
                      },
                    ]}
                  />
                ) : null
            : undefined
        }
      />

      <ConfirmDialog
        open={unlinkTarget !== null}
        onOpenChange={(open) => {
          if (!open) setUnlinkTarget(null);
        }}
        title="Unlink this bill?"
        description={
          unlinkTarget
            ? `${unlinkTarget.reference_number?.trim() || "The bill"} stays in Accounting › Bills; it is only no longer one of this work order's shop bills.`
            : undefined
        }
        confirmLabel="Unlink"
        pendingLabel="Unlinking…"
        isPending={unlinkBill.isPending}
        onConfirm={() => void handleConfirmUnlink()}
      />
    </>
  );
}
