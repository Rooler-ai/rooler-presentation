"use client";

import { useState, type ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { IconLink03, IconPlus } from "@/shared/ui/icons";

import type { WorkOrderPaymentRead, WorkOrderRead } from "../../../model/types";
import { WorkOrderBillsTable } from "./work-order-bills-table";
import { WorkOrderLinkBillDialog } from "./work-order-link-bill-dialog";
import { WorkOrderPaymentDialog } from "./work-order-payment-dialog";
import { WorkOrderPaymentsTable } from "./work-order-payments-table";

/**
 * The work order page's Payments tab (Figma 6690:152775; the frame's columns
 * were only an example — the content is BAC-522's): two white blocks in the
 * tab's column, Payments over Bills, 4px apart, Bills running to the column's
 * bottom like the last blocks on Main.
 *
 * - **Payments**: the money paid to the repair shop, recorded by hand, with
 *   Add payment for whoever may update the work order. No totals over the
 *   table (taken out at the user's call, 2026-11-13).
 * - **Bills**: the shop bills linked to the work order — one or several (Link
 *   bill picks them from Accounting › Bills, which needs `bills:read`) — and
 *   the bills its vendor shares landed on.
 */
export function WorkOrderPaymentsPanel({ workOrder }: { workOrder: WorkOrderRead }) {
  const canUpdate = useCan(PERMISSIONS.WORK_ORDER_UPDATE);
  const canReadBills = useCan(PERMISSIONS.BILLS_READ);
  const [paymentDialog, setPaymentDialog] = useState<{
    open: boolean;
    payment: WorkOrderPaymentRead | null;
  }>({ open: false, payment: null });
  const [linkOpen, setLinkOpen] = useState(false);

  // A work order can carry several shop bills (backend c95d9301), so Link bill
  // stays while some are linked; the dialog marks the ones already linked.
  const canLinkBill = canUpdate && canReadBills;

  return (
    <>
      <PaymentsTabBlock
        title="Payments"
        action={
          canUpdate ? (
            <Button
              variant="outline"
              className="h-9 shrink-0 rounded-[10px] px-4 text-primary"
              onClick={() => setPaymentDialog({ open: true, payment: null })}
            >
              <IconPlus className="size-4" aria-hidden="true" />
              Add payment
            </Button>
          ) : null
        }
      >
        <WorkOrderPaymentsTable
          workOrderUuid={workOrder.uuid}
          canUpdate={canUpdate}
          onEdit={(payment) => setPaymentDialog({ open: true, payment })}
        />
      </PaymentsTabBlock>

      <PaymentsTabBlock
        title="Bills"
        className="flex-1"
        action={
          canLinkBill ? (
            <Button
              variant="outline"
              className="h-9 shrink-0 rounded-[10px] px-4 text-primary"
              onClick={() => setLinkOpen(true)}
            >
              <IconLink03 className="size-4" aria-hidden="true" />
              Link bill
            </Button>
          ) : null
        }
      >
        <WorkOrderBillsTable
          workOrderUuid={workOrder.uuid}
          canUpdate={canUpdate}
          canReadBills={canReadBills}
        />
      </PaymentsTabBlock>

      <WorkOrderPaymentDialog
        open={paymentDialog.open}
        onOpenChange={(open) => setPaymentDialog((prev) => ({ ...prev, open }))}
        workOrder={workOrder}
        payment={paymentDialog.payment}
      />
      <WorkOrderLinkBillDialog open={linkOpen} onOpenChange={setLinkOpen} workOrder={workOrder} />
    </>
  );
}

/** One of the tab's white blocks: the Line Items section's chrome (frame 6690:153398). */
function PaymentsTabBlock({
  title,
  action,
  className,
  children,
}: {
  title: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("flex flex-col gap-2 bg-surface p-3", className)}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 text-lg/6 font-semibold text-label">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
