"use client";

import type { ColumnDef, FilterFn } from "@/shared/ui/data-grid-table";
import { MoreHorizontal, Trash2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { companyColumn, InlineNoteCell } from "@/shared/ui";

import type { PayrollRunRow } from "../../model/payroll-run";
import { formatApDate, formatApMoney, formatApPeriod } from "../../lib/formatters";
import { PAYROLL_RUN_DELETABLE_STATUSES } from "../../model/status-config";
import { PayrollRunStatusBadge } from "../payroll-run-status-badge";
import type { PayrollRunColumnActions } from "./types";

export { type PayrollRunColumnActions } from "./types";

const statusFilterFn: FilterFn<PayrollRunRow> = (row, columnId, filterValue: string[]) => {
  if (!filterValue?.length) return true;
  return filterValue.includes(row.getValue(columnId) as string);
};

/**
 * Trailing "…" row menu — delete only, and only while the run is still pending.
 * Opening a run is the row click itself, so there is nothing to show otherwise:
 * the trigger is dropped rather than left to open an empty menu.
 */
export function RowActions({
  row,
  actions,
}: {
  row: PayrollRunRow;
  actions: PayrollRunColumnActions;
}) {
  const canDelete = useCan(PERMISSIONS.AP_PAYROLL_DELETE);
  if (!canDelete || !PAYROLL_RUN_DELETABLE_STATUSES.includes(row.status)) return null;

  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground"
            aria-label="Row actions"
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onSelect={() => actions.onRequestDelete(row)}
          >
            <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export interface PayrollRunNotesActions {
  /** PATCH the run's note; resolves `true` once saved (the caller toasts a failure). */
  onUpdateNotes: (runUuid: string, notes: string | null) => Promise<boolean>;
}

/**
 * The run's note, edited in place (`InlineNoteCell`) by a holder of
 * `ap_payroll:update`. Notes is the last column, and a row with an action has
 * the table's "…" overlay on its right edge — `reserveEnd` keeps the note and
 * its pen clear of it, or a click there would open the run.
 */
function NotesCell({
  row,
  actions,
  reserveEnd,
}: {
  row: PayrollRunRow;
  actions: PayrollRunNotesActions;
  reserveEnd: boolean;
}) {
  const canUpdate = useCan(PERMISSIONS.AP_PAYROLL_UPDATE);
  return (
    <div className={reserveEnd ? "w-full min-w-0 pr-16" : "w-full min-w-0"}>
      <InlineNoteCell
        note={row.notes}
        canEdit={canUpdate}
        ariaLabel="Run note"
        onSave={(note) => actions.onUpdateNotes(row.uuid, note)}
      />
    </div>
  );
}

export interface PayrollRunColumnOptions extends PayrollRunNotesActions {
  /** Add the run's Company column — only while the page spans several companies. */
  showCompany?: boolean;
  /** The row gets the table's "…" overlay (`renderRowActions`) — its Notes cell keeps clear of it. */
  hasRowActions?: (row: PayrollRunRow) => boolean;
}

export function getColumns({
  showCompany = false,
  hasRowActions = () => false,
  ...actions
}: PayrollRunColumnOptions): ColumnDef<PayrollRunRow>[] {
  return [
    {
      id: "settlement_number",
      accessorKey: "settlement_number",
      header: "Settlement",
      cell: ({ row }) => (
        <span className="text-sm font-medium text-label">
          {row.original.settlement_number ?? "Draft run"}
        </span>
      ),
      size: 170,
      minSize: 140,
      enableHiding: false,
    },
    ...(showCompany
      ? [
          companyColumn<PayrollRunRow>((run) => run.company, {
            enableSorting: false,
          }),
        ]
      : []),
    {
      id: "period",
      accessorFn: (row) => row.period_start,
      header: "Pay period",
      cell: ({ row }) => (
        <span className="text-sm text-label">
          {formatApPeriod(row.original.period_start, row.original.period_end)}
        </span>
      ),
      size: 220,
      minSize: 180,
      enableSorting: false,
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <PayrollRunStatusBadge status={row.original.status} />,
      filterFn: statusFilterFn,
      size: 140,
      minSize: 120,
    },
    {
      // The pay day — what the Salary payout grid files the run's settlements
      // under. A paid run without it is missing from that grid.
      id: "paid_at",
      accessorKey: "paid_at",
      header: "Paid on",
      cell: ({ row }) =>
        row.original.paid_at ? (
          <span className="text-sm text-label">{formatApDate(row.original.paid_at)}</span>
        ) : (
          <span className="text-sm text-label-tertiary">—</span>
        ),
      size: 120,
      minSize: 100,
      enableSorting: false,
    },
    {
      id: "driver_line_count",
      accessorKey: "driver_line_count",
      header: "Drivers",
      cell: ({ row }) => (
        <span className="text-sm tabular-nums text-label">{row.original.driver_line_count}</span>
      ),
      size: 90,
      minSize: 80,
    },
    {
      id: "total_gross",
      accessorKey: "total_gross",
      header: "Gross",
      cell: ({ row }) => (
        <span className="text-sm tabular-nums text-label">
          {formatApMoney(row.original.total_gross)}
        </span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "total_pay",
      accessorKey: "total_pay",
      header: "Linehaul pay",
      cell: ({ row }) => (
        <span className="text-sm tabular-nums text-label">
          {row.original.total_pay != null ? formatApMoney(row.original.total_pay) : "—"}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "total_accessories",
      accessorKey: "total_accessories",
      header: "Accessorials",
      cell: ({ row }) => (
        <span className="text-sm tabular-nums text-label">
          {row.original.total_accessories != null
            ? formatApMoney(row.original.total_accessories)
            : "—"}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "total_deductions",
      accessorKey: "total_deductions",
      header: "Deductions",
      cell: ({ row }) => (
        <span className="text-sm tabular-nums text-label-secondary">
          {formatApMoney(row.original.total_deductions)}
        </span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "total_net",
      accessorKey: "total_net",
      header: "Net",
      cell: ({ row }) => (
        <span className="text-sm font-medium tabular-nums text-label">
          {formatApMoney(row.original.total_net)}
        </span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "created_by",
      accessorKey: "created_by_name",
      header: "Created by",
      cell: ({ row }) => (
        <span className="block truncate text-sm text-label-secondary">
          {row.original.created_by_name || "—"}
        </span>
      ),
      size: 170,
      minSize: 130,
      enableSorting: false,
    },
    {
      id: "created_at",
      accessorKey: "created_at",
      header: "Created",
      cell: ({ row }) => (
        <span className="text-sm text-label-secondary">
          {formatApDate(row.original.created_at)}
        </span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "notes",
      accessorKey: "notes",
      header: "Notes",
      // Last, so the figures stay together and the widest column takes the tail.
      cell: ({ row }) => (
        <NotesCell row={row.original} actions={actions} reserveEnd={hasRowActions(row.original)} />
      ),
      size: 240,
      minSize: 160,
      enableSorting: false,
    },
  ];
}
