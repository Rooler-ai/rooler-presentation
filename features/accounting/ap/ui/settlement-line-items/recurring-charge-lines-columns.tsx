"use client";

import { formatQuantityRate } from "@/shared/schemas";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import {
  chargeLineTypeLabel,
  isPerMileChargeLine,
  perMileChargeLineCalculation,
  type ChargeLineRow,
} from "../../model/charge-line";
import { formatApMoney } from "../../lib/formatters";
import { ColumnHeader } from "../column-header";
import { FooterLabel, FooterValue } from "./footer-cells";

export interface RecurringChargeLineColumnActions {
  /**
   * Sum of the rows shown here. Deliberately not the settlement's
   * `total_deductions`: that covers manual charges too, so it would overstate
   * under a tab holding only the recurring half.
   */
  total?: string | null;
}

/**
 * The mark on a line whose amount someone typed by hand. It stands where the
 * calculation would be on a per-mile line — that amount no longer follows the
 * miles, so "miles × rate" would not add up to it.
 */
function EditedMark({ perMile }: { perMile: boolean }) {
  const reason = perMile
    ? "The amount was typed by hand. It no longer follows the miles on this statement."
    : "The amount was typed by hand. It no longer follows the recurring charge.";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          aria-label={`Edited: ${reason}`}
          className="w-fit cursor-help rounded-md border border-line bg-surface-secondary px-1.5 text-xs leading-5 font-medium text-label-secondary outline-none focus-visible:text-label"
        >
          Edited
        </span>
      </TooltipTrigger>
      <TooltipContent>{reason}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Charge lines this settlement inherited from a recurring template.
 *
 * They are the same `ChargeLine` rows the Charges tab lists, split out because
 * they are not the operator's own entries: payroll seeds them each period from
 * the driver's active recurring charges, and they carry `financial_type: null` —
 * the label lives on the template.
 *
 * Read-only. Editing one here would only change this period; the template is
 * managed in company settings, and stopping a charge means deactivating it there.
 */
export function getRecurringChargeLineColumns({
  total,
}: RecurringChargeLineColumnActions = {}): ColumnDef<ChargeLineRow>[] {
  return [
    {
      id: "financial_type",
      accessorFn: (row) => chargeLineTypeLabel(row) ?? "",
      header: () => <ColumnHeader label="Type" />,
      footer: () => (total != null ? <FooterLabel>Total</FooterLabel> : null),
      cell: ({ row }) => (
        <span className="truncate text-sm font-medium">
          {chargeLineTypeLabel(row.original) ?? "—"}
        </span>
      ),
      size: 180,
      minSize: 140,
    },
    {
      id: "description",
      accessorKey: "description",
      header: () => <ColumnHeader label="Description" />,
      // The line's own detail, falling back to the template's — either way it is
      // per-driver detail ("Kenworth T680, lease #4471"), never the label.
      cell: ({ row }) => {
        const detail =
          row.original.description?.trim() || row.original.recurringDescription?.trim();
        return (
          <span className="block truncate text-sm" title={detail || undefined}>
            {detail || "—"}
          </span>
        );
      },
      size: 240,
      minSize: 160,
    },
    {
      id: "amount",
      accessorKey: "amount",
      header: () => <ColumnHeader label="Amount" />,
      cell: ({ row }) => {
        const line = row.original;
        const perMile = isPerMileChargeLine(line);
        // A per-mile line is explained from its own rate ("1,240.5 mi × $0.12");
        // a flat one keeps the amount ÷ quantity caption. Once the amount of a
        // per-mile line is typed by hand neither applies — the mark says why.
        const calculation = perMile
          ? perMileChargeLineCalculation(line)
          : formatQuantityRate(line.amount, line.quantity);
        return (
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="font-medium tabular-nums">{formatApMoney(line.amount)}</span>
            {calculation ? (
              <span className="text-xs text-label-tertiary tabular-nums">{calculation}</span>
            ) : null}
            {line.amountOverridden ? <EditedMark perMile={perMile} /> : null}
          </div>
        );
      },
      footer: () => (total != null ? <FooterValue>{formatApMoney(total)}</FooterValue> : null),
      // Wide enough for "2,194.12 loaded mi × $0.0525".
      size: 220,
      minSize: 110,
    },
  ];
}
