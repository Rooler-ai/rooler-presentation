"use client";

import { useState } from "react";

import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { IconEdit02 } from "@/shared/ui/icons";

import { useWorkOrderDetailLineItemsQuery } from "../../hooks/use-work-order-detail-line-items-query";
import type { WorkOrderRead } from "../../model/types";
import { WorkOrderLineItemTotals } from "./work-order-line-item-totals";
import { WorkOrderLineItemsEditor } from "./work-order-line-items-editor";
import { WorkOrderLineItemsTable } from "./work-order-line-items";

/**
 * "Line Items" of the work order page (Figma 6564:144620): the title with the
 * order's totals as chips under it, Edit on the right, then the read grid — or
 * the editor in its place.
 *
 * Line items are fetched here (not embedded in `workOrder` any more — see
 * `useWorkOrderDetailLineItemsQuery`) and Edit is gated on the fetch actually
 * having succeeded: the editor always sends its full row set on save, and
 * `WorkOrderUpdate.line_items` REPLACES the work order's items rather than
 * leaving them untouched. Letting Edit mount on a failed/loading fetch would
 * seed it from an empty list and a Save would delete every real line item.
 */
export function WorkOrderLineItemsSection({
  workOrder,
  className,
}: {
  workOrder: WorkOrderRead;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const canEdit = useCan(PERMISSIONS.WORK_ORDER_UPDATE);

  const {
    data: lineItems,
    isLoading,
    isError,
    isSuccess,
  } = useWorkOrderDetailLineItemsQuery(workOrder.uuid, workOrder.work_order_number);

  return (
    <section className={cn("flex flex-col gap-2 bg-surface p-3", className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="text-lg/6 font-semibold text-label">Line Items</h2>
          {/* The saved totals; the editor previews its own while it is open. */}
          {editing ? null : <WorkOrderLineItemTotals workOrder={workOrder} />}
        </div>
        {canEdit && !editing ? (
          <Button
            variant="outline"
            className="h-9 shrink-0 rounded-[10px] px-3"
            onClick={() => setEditing(true)}
            disabled={!isSuccess}
            title={isSuccess ? undefined : "Line items are still loading"}
          >
            <IconEdit02 className="size-4" aria-hidden="true" />
            Edit
          </Button>
        ) : null}
      </div>

      {isError ? (
        <p className="py-6 text-center text-sm/5 font-medium text-label-tertiary">
          Couldn&apos;t load line items. Try reloading the page.
        </p>
      ) : editing && lineItems ? (
        <WorkOrderLineItemsEditor
          workOrder={workOrder}
          lineItems={lineItems}
          onDone={() => setEditing(false)}
        />
      ) : (
        <WorkOrderLineItemsTable lineItems={lineItems ?? []} isLoading={isLoading} />
      )}
    </section>
  );
}
