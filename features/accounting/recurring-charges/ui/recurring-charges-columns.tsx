"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { MoreHorizontal, Pause, Pencil, Play, Trash2 } from "lucide-react";

import { companyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { formatChargedPerRate, formatDate, formatMoney, titleCase } from "../lib/formatters";
import { isPerMileCharge, type RecurringChargeRow } from "../model/recurring-charge";
import { RecurringChargeActiveBadge } from "./recurring-charge-status-badge";

/** Verb + icon shown for each transition target. */
export interface RecurringChargeColumnActions {
  isMutating: boolean;
  /** RBAC `ap_payroll:update` / `:delete` — computed by the table. */
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: (row: RecurringChargeRow) => void;
  /** Flip `is_active` — the status transitions are gone. */
  onToggleActive: (row: RecurringChargeRow, isActive: boolean) => void;
  onDelete: (row: RecurringChargeRow) => void;
  /** Add the charge's Company column — only while the page spans several companies. */
  showCompany?: boolean;
}

export function getRecurringChargeColumns({
  isMutating,
  canUpdate,
  canDelete,
  onEdit,
  onToggleActive,
  onDelete,
  showCompany = false,
}: RecurringChargeColumnActions): ColumnDef<RecurringChargeRow>[] {
  return [
    {
      id: "target",
      accessorKey: "targetName",
      header: "Target",
      cell: ({ row }) => <span className="font-medium">{row.original.targetName}</span>,
      size: 180,
      minSize: 140,
    },
    ...(showCompany
      ? [
          companyColumn<RecurringChargeRow>((row) => row.company, {
            enableSorting: false,
          }),
        ]
      : []),
    {
      id: "financial_type",
      accessorKey: "financial_type_name",
      header: "Type",
      // What the deduction is. Replaces the free-text `name` the API dropped —
      // `description` is per-driver detail now, so without this the table says
      // nothing about what is being deducted.
      cell: ({ row }) => (
        <span className="font-medium">{row.original.financial_type_name || "—"}</span>
      ),
      size: 180,
      minSize: 140,
    },
    {
      id: "description",
      accessorKey: "description",
      header: "Description",
      cell: ({ row }) => row.original.description,
      size: 220,
      minSize: 160,
    },
    {
      id: "amount",
      accessorKey: "amount",
      header: "Amount",
      cell: ({ row }) => {
        // A per-mile charge has no amount of its own: `amount` is only the rate
        // rounded to cents, and the quantity is not read. The rate is the figure.
        if (isPerMileCharge(row.original.charged_per)) {
          return (
            <span className="tabular-nums">
              {formatChargedPerRate(row.original.rate, row.original.charged_per)}
            </span>
          );
        }
        const qty = Number(row.original.quantity);
        const rate = Number(row.original.amount);
        // `amount` is the per-unit rate; with a quantity the fired total is amount × qty.
        const perPeriod =
          Number.isFinite(qty) && qty > 0 && qty !== 1 && Number.isFinite(rate)
            ? `${qty.toLocaleString("en-US", { maximumFractionDigits: 4 })} × ${formatMoney(row.original.amount)} = ${formatMoney(String(rate * qty))}`
            : null;
        return (
          <div className="flex min-w-0 flex-col">
            <span className="tabular-nums">
              {perPeriod ? formatMoney(String(rate * qty)) : formatMoney(row.original.amount)}
            </span>
            {perPeriod ? <span className="text-xs text-label-tertiary">{perPeriod}</span> : null}
          </div>
        );
      },
      // Wide enough for "$0.1234 / loaded mi".
      size: 160,
      minSize: 100,
    },
    {
      id: "frequency",
      accessorKey: "frequency",
      header: "Frequency",
      // A per-mile charge is on every statement of the driver — it has no frequency.
      cell: ({ row }) =>
        isPerMileCharge(row.original.charged_per) ? "—" : titleCase(row.original.frequency),
      size: 140,
      minSize: 120,
    },
    {
      id: "is_active",
      accessorKey: "is_active",
      header: "Status",
      cell: ({ row }) => <RecurringChargeActiveBadge isActive={row.original.is_active} />,
      size: 120,
      minSize: 100,
    },
    {
      id: "effective",
      header: "Effective",
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {[formatDate(row.original.effective_from), formatDate(row.original.effective_to)]
            .filter((v) => v !== "—")
            .join(" – ") || "—"}
        </span>
      ),
      size: 180,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => {
        if (!canUpdate && !canDelete) return null;
        return (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground"
                  disabled={isMutating}
                  aria-label="Row actions"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                {canUpdate ? (
                  <>
                    <DropdownMenuItem onSelect={() => onEdit(row.original)}>
                      <Pencil className="mr-2 h-3.5 w-3.5" /> Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => onToggleActive(row.original, !row.original.is_active)}
                    >
                      {row.original.is_active ? (
                        <>
                          <Pause className="mr-2 h-3.5 w-3.5" /> Deactivate
                        </>
                      ) : (
                        <>
                          <Play className="mr-2 h-3.5 w-3.5" /> Activate
                        </>
                      )}
                    </DropdownMenuItem>
                  </>
                ) : null}
                {canDelete ? (
                  <>
                    {canUpdate ? <DropdownMenuSeparator /> : null}
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onSelect={() => onDelete(row.original)}
                    >
                      <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
      size: 56,
      minSize: 56,
      enableSorting: false,
      enableHiding: false,
    },
  ];
}
