"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { MoreHorizontal, Pause, Pencil, Play, Trash2 } from "lucide-react";

import { TruncatedText, companyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { formatMoney } from "@/shared/lib/format";

import { chargeMonthLabel } from "../lib/month";
import type { EmployeeRecurringChargeRow } from "../model/employee-recurring-charge";
import { EmployeeRecurringChargeActiveBadge } from "./employee-recurring-charge-status-badge";

export interface EmployeeRecurringChargeColumnActions {
  isMutating: boolean;
  /** RBAC `employee_pay:update` — the one permission behind edit, pause and stop. */
  canUpdate: boolean;
  /**
   * The signed-in user. Nobody changes their own pay (`403 self_pay`), and a
   * charge carries no `can_edit` of its own, so their own row has no actions.
   */
  viewerUuid?: string | null;
  onEdit: (row: EmployeeRecurringChargeRow) => void;
  /** Flip `is_active`. */
  onToggleActive: (row: EmployeeRecurringChargeRow, isActive: boolean) => void;
  onStop: (row: EmployeeRecurringChargeRow) => void;
  /** Add the charge's Company column — only while the page spans several companies. */
  showCompany?: boolean;
}

export function getEmployeeRecurringChargeColumns({
  isMutating,
  canUpdate,
  viewerUuid,
  onEdit,
  onToggleActive,
  onStop,
  showCompany = false,
}: EmployeeRecurringChargeColumnActions): ColumnDef<EmployeeRecurringChargeRow>[] {
  return [
    {
      id: "employee",
      accessorKey: "employeeName",
      header: "Employee",
      cell: ({ row }) => <span className="font-medium">{row.original.employeeName}</span>,
      size: 200,
      minSize: 140,
    },
    ...(showCompany
      ? [
          companyColumn<EmployeeRecurringChargeRow>((row) => row.company, {
            enableSorting: false,
          }),
        ]
      : []),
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
      // A number, so the column sorts by value — a decimal string sorts as text
      // ("100.00" before "20.00").
      accessorFn: (row) => Number(row.amount),
      header: "Amount",
      cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.amount)}</span>,
      size: 130,
      minSize: 100,
    },
    {
      id: "start_month",
      accessorKey: "start_month",
      header: "Start month",
      cell: ({ row }) => chargeMonthLabel(row.original.start_month),
      size: 130,
      minSize: 110,
    },
    {
      id: "end_month",
      accessorKey: "end_month",
      header: "End month",
      cell: ({ row }) =>
        row.original.end_month ? (
          chargeMonthLabel(row.original.end_month)
        ) : (
          <span className="text-label-tertiary">No end</span>
        ),
      size: 130,
      minSize: 110,
    },
    {
      id: "is_active",
      accessorKey: "is_active",
      header: "Status",
      cell: ({ row }) => <EmployeeRecurringChargeActiveBadge isActive={row.original.is_active} />,
      size: 120,
      minSize: 100,
    },
    {
      id: "notes",
      accessorKey: "notes",
      header: "Notes",
      cell: ({ row }) =>
        row.original.notes ? (
          <TruncatedText className="text-label-secondary">{row.original.notes}</TruncatedText>
        ) : (
          "—"
        ),
      size: 220,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => {
        if (!canUpdate) return null;
        if (viewerUuid && row.original.employee_uuid === viewerUuid) return null;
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
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onSelect={() => onStop(row.original)}
                >
                  <Trash2 className="mr-2 h-3.5 w-3.5" /> Stop
                </DropdownMenuItem>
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
