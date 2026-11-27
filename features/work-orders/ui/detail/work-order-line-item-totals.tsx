"use client";

import { cn } from "@/shared/lib/cn";

import { formatWoMoney } from "../../lib/formatters";
import { getWorkOrderTypeLabel } from "../../model/status-config";
import type { WorkOrderRead } from "../../model/types";

function TotalChip({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: string;
  /** The grand total: 14px label, semibold figure (6564:144745). */
  emphasis?: boolean;
}) {
  return (
    <span className="flex h-8 shrink-0 items-center gap-2 overflow-hidden rounded-[10px] border border-line pr-3">
      <span
        className={cn(
          "flex h-full items-center bg-surface-secondary px-2 font-medium text-label-secondary",
          emphasis ? "text-sm/5" : "text-xs/4",
        )}
      >
        {label}
      </span>
      <span
        className={cn(
          "text-label",
          emphasis ? "text-sm/[18px] font-semibold" : "text-xs/4 font-medium",
        )}
      >
        {value}
      </span>
    </span>
  );
}

/**
 * A percent rate as a person writes it: the API sends it as a four-decimal
 * string ("10.0000", "8.2500"), which read "Tax (10.0000%)". → "10", "8.25".
 */
const rateOf = (value: string | number | null | undefined): string => {
  const rate = Number(value);
  return Number.isFinite(rate) ? String(rate) : String(value ?? "");
};

/**
 * The order's totals as a chip row under the Line Items title (Figma
 * 6564:144723): Parts · Labor · Subtotal · Tax · Fee, then "Total · <type>"
 * emphasised. The figures are the backend's (`WorkOrderRead.total_*`), not a
 * client-side sum of the rows; a percent tax / fee names its rate.
 */
export function WorkOrderLineItemTotals({ workOrder: wo }: { workOrder: WorkOrderRead }) {
  const taxLabel = wo.tax_is_percent ? `Tax (${rateOf(wo.tax_value)}%)` : "Tax";
  const feeLabel = wo.fee_is_percent ? `Fee (${rateOf(wo.fee_value)}%)` : "Fee";
  const totalLabel = wo.work_order_type
    ? `Total · ${getWorkOrderTypeLabel(wo.work_order_type)}`
    : "Total";

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <TotalChip label="Parts" value={formatWoMoney(wo.total_parts)} />
      <TotalChip label="Labor" value={formatWoMoney(wo.total_labor)} />
      <TotalChip label="Subtotal" value={formatWoMoney(wo.subtotal)} />
      <TotalChip label={taxLabel} value={formatWoMoney(wo.tax_amount)} />
      <TotalChip label={feeLabel} value={formatWoMoney(wo.fee_amount)} />
      <TotalChip label={totalLabel} value={formatWoMoney(wo.total_cost)} emphasis />
    </div>
  );
}
