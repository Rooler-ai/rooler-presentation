"use client";

import * as React from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { Loader2, Lock, LockOpen, Send } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import {
  CellCopyButton,
  DriverContractIndicator,
  DriverPageLink,
  cellActionsOverlayBase,
} from "@/shared/ui";
import { cn } from "@/shared/lib/cn";
import { getDriverContractIndicatorLabel } from "@/shared/lib/driver-contract-indicators";
import { IconFile06 } from "@/shared/ui/icons";
import {
  DriverPayrollLineStatus,
  type DriverPayrollLineStatus as SettlementStatus,
} from "@/shared/api/generated/models";

import type { DriverPayrollLineRow } from "../model/driver-payroll-line";
import {
  DRIVER_PAYROLL_LINE_STATUS_CONFIG,
  PAYROLL_RUN_STATUS_CONFIG,
} from "../model/status-config";
import { formatApDate, formatApMiles, formatApMoney, formatContractRate } from "../lib/formatters";
import { ColumnHeader } from "./column-header";
import { SettlementStatusBadge } from "./settlement-status-badge";

/**
 * Columns that only the company-wide Statements tab shows. A run page already
 * names its run, and the run and driver pages keep the set they had. Rate and
 * Settled at are on every page: the frozen rate is what explains a payout,
 * and the settle date is the one date a run page reads. The Contract column
 * stays here — the driver cell already carries the type as a pill.
 */
export const STATEMENTS_TAB_ONLY_COLUMN_IDS: ReadonlySet<string> = new Set([
  "run_number",
  "run_status",
  "created_at",
  "updated_at",
  "contract_type",
]);

const MutedCell = ({ value }: { value: string | null | undefined }) => (
  <span className="min-w-0 truncate text-muted-foreground">{value || "—"}</span>
);

/** `{"loaded": 0.88, "deadhead": 0.6}` → "$0.88/mi loaded · $0.60/mi empty". */
const formatCpmRates = (rates: Record<string, unknown> | null): string | null => {
  if (!rates) return null;
  const part = (key: string, label: string) => {
    const value = rates[key];
    return typeof value === "number" || typeof value === "string"
      ? `${formatApMoney(String(value))}/mi ${label}`
      : null;
  };
  const parts = [part("loaded", "loaded"), part("deadhead", "empty")].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
};

/** The frozen rate: split per-mile rates when a CPM contract has them, else the single value. */
const contractRateLabel = (row: DriverPayrollLineRow): string =>
  (row.rate_type === "cpm" ? formatCpmRates(row.cpm_rates) : null) ??
  formatContractRate(row.rate_type, row.rate_value);

/** One of the statement's earnings parts — optional on the wire, so "—" when absent. */
const earningsPartColumn = (
  id: "load_pay" | "total_trip_gross" | "accessories" | "other_pays",
  label: string,
): ColumnDef<DriverPayrollLineRow> => ({
  id,
  accessorKey: id,
  header: () => <ColumnHeader label={label} />,
  cell: ({ row }) => {
    const value = row.original[id];
    return <span className="tabular-nums">{value != null ? formatApMoney(value) : "—"}</span>;
  },
  size: 130,
  minSize: 110,
});

export interface RunSettlementsColumnActions {
  /** Open a row's settlement detail. Receives the full row so a company-wide
   * caller (Statements tab) can resolve the run-scoped URL from `run_uuid`. */
  onOpenSettlement: (row: DriverPayrollLineRow) => void;
  /** Open the driver detail panel (URL query opener). */
  onOpenDriver: (driverId: string) => void;
  /** Copy a text block to the clipboard with a toast. */
  onCopyText: (text: string, title: string) => void | Promise<void>;
  /** Settle/dispute/cancel via POST /driver-payroll-lines/{id}/status. */
  onTransitionStatus: (dplUuid: string, target: SettlementStatus) => void;
  /** Recall a settled line back to unsettled (dedicated endpoint). */
  onRecallStatus: (dplUuid: string) => void;
  /** Open the "send settlement" channel-picker modal for a row. */
  onSendSettlement: (row: DriverPayrollLineRow) => void;
  /** Open a row's statement PDF in the viewer sheet — it downloads from there. */
  onViewPdf: (row: DriverPayrollLineRow) => void;
  /** Lock an unlocked row or unlock a locked one; the table confirms each. */
  onToggleLock: (row: DriverPayrollLineRow) => void;
  /** uuid of the row whose status mutation is in flight (disables that select). */
  pendingStatusUuid: string | null;
  /** uuid of the row whose lock change is in flight (spinner on that row). */
  pendingLockUuid: string | null;
  /** RBAC `ap_payroll:update` — gates Send and Lock / Unlock (computed by the table). */
  canUpdate: boolean;
}

/** Plain-text settlement summary for the row's "copy" action. */
const buildSettlementCopyText = (row: DriverPayrollLineRow): string =>
  [
    `Statement #: ${row.statement_number ?? "—"}`,
    `Driver: ${row.driver_name}`,
    `Status: ${DRIVER_PAYROLL_LINE_STATUS_CONFIG[row.status].label}`,
    `Trips: ${row.total_trips}`,
    `Miles: ${formatApMiles(row.total_miles)}`,
    `Earnings: ${formatApMoney(row.total_gross)}`,
    `Deductions: ${formatApMoney(row.total_deductions)}`,
    `Payout: ${formatApMoney(row.total_net)}`,
  ].join("\n");

/** Driver cell — click (or the overlay "Open") opens driver details; the copy
 * button yanks a settlement summary. Mirrors the loads/live-board driver cell,
 * contract-type pill included — the type frozen on the settlement, not the
 * driver's contract today (same as the Statements tab's Contract column). */
function DriverCell({
  row,
  actions,
}: {
  row: { original: DriverPayrollLineRow };
  actions: RunSettlementsColumnActions;
}) {
  const { driver_uuid, driver_name, contract_type } = row.original;

  return (
    <div className="group/cell relative flex w-full min-w-0 max-w-full items-center gap-2 pr-2">
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
        <DriverContractIndicator contractType={contract_type} />
        <DriverPageLink driverUuid={driver_uuid} name={driver_name} />
      </div>
      <div className={cellActionsOverlayBase}>
        <CellCopyButton
          onCopy={(event) => {
            event.stopPropagation();
            void actions.onCopyText(buildSettlementCopyText(row.original), "Statement details");
          }}
          ariaLabel="Copy statement details"
        />
      </div>
    </div>
  );
}

/** Row action rail — a quiet, icon-only Send + Lock + PDF cluster kept
 * right-aligned so it reads as a single column of controls without competing
 * with the row data. */
function ActionsCell({
  row,
  actions,
}: {
  row: DriverPayrollLineRow;
  actions: RunSettlementsColumnActions;
}) {
  const isLockPending = actions.pendingLockUuid === row.uuid;
  // A settled statement leaves its lock through Recall, which also reverses the
  // balances it realized — the statement page's "⋮" menu applies the same rule.
  const lockedBySettling = row.is_locked && row.status === DriverPayrollLineStatus.settled;

  // Circular pill buttons (Figma 736:16529) — subtle filled discs, right-aligned.
  const pillBase =
    "flex size-[30px] shrink-0 items-center justify-center rounded-full border border-line bg-surface-secondary text-label-secondary";
  const pillClass = cn(pillBase, "cursor-pointer hover:bg-surface-tertiary hover:text-label");

  return (
    <div className="flex items-center justify-end gap-2">
      {actions.canUpdate && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={pillClass}
          onClick={(event) => {
            event.stopPropagation();
            actions.onSendSettlement(row);
          }}
          aria-label={`Send statement to ${row.driver_name}`}
          title="Send"
        >
          <Send className="h-4 w-4" aria-hidden />
        </Button>
      )}
      {/* The icon is the current state — a closed lock is a locked statement. */}
      {actions.canUpdate &&
        (lockedBySettling ? (
          <span className={cn(pillBase, "opacity-60")} title="Locked by settling — recall to edit">
            <Lock className="h-4 w-4" aria-hidden />
            <span className="sr-only">Locked</span>
          </span>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(pillClass, row.is_locked && "text-label")}
            disabled={isLockPending}
            onClick={(event) => {
              event.stopPropagation();
              actions.onToggleLock(row);
            }}
            aria-label={`${row.is_locked ? "Unlock" : "Lock"} statement for ${row.driver_name}`}
            title={row.is_locked ? "Locked — unlock" : "Lock"}
          >
            {isLockPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : row.is_locked ? (
              <Lock className="h-4 w-4" aria-hidden />
            ) : (
              <LockOpen className="h-4 w-4" aria-hidden />
            )}
          </Button>
        ))}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={pillClass}
        onClick={(event) => {
          event.stopPropagation();
          actions.onViewPdf(row);
        }}
        aria-label={`View statement PDF for ${row.driver_name}`}
        title="View PDF"
      >
        <IconFile06 className="h-4 w-4" aria-hidden />
      </Button>
    </div>
  );
}

export function getRunSettlementsColumns(
  actions: RunSettlementsColumnActions,
): ColumnDef<DriverPayrollLineRow>[] {
  return [
    {
      id: "statement_number",
      accessorKey: "statement_number",
      // The cell is `statement_number`, so the header names it: a settlement is
      // the run this row sits on, the statement is the row itself.
      header: () => <ColumnHeader label="Statement" />,
      cell: ({ row }) => (
        <Button
          variant="link"
          className="h-auto justify-start p-0 text-sm font-medium"
          onClick={() => actions.onOpenSettlement(row.original)}
        >
          {row.original.statement_number ?? "Open"}
        </Button>
      ),
      size: 150,
      minSize: 120,
      enableHiding: false,
    },
    {
      id: "driver_name",
      accessorKey: "driver_name",
      header: () => <ColumnHeader label="Driver" />,
      cell: ({ row }) => <DriverCell row={row} actions={actions} />,
      size: 220,
      minSize: 180,
    },
    {
      id: "run_number",
      accessorKey: "run_number",
      header: () => <ColumnHeader label="Run" />,
      cell: ({ row }) => <MutedCell value={row.original.run_number} />,
      size: 130,
      minSize: 110,
    },
    {
      id: "run_status",
      accessorKey: "run_status",
      header: () => <ColumnHeader label="Run status" />,
      cell: ({ row }) => {
        const status = row.original.run_status;
        if (!status) return <MutedCell value={null} />;
        const config = PAYROLL_RUN_STATUS_CONFIG[status];
        return <span className={cn("truncate", config.textClassName)}>{config.label}</span>;
      },
      size: 120,
      minSize: 100,
    },
    {
      id: "status",
      accessorKey: "status",
      header: () => <ColumnHeader label="Status" />,
      // The lock state reads off the row's Lock button in Actions.
      cell: ({ row }) => <SettlementStatusBadge status={row.original.status} />,
      size: 120,
      minSize: 100,
    },
    {
      id: "contract_type",
      accessorKey: "contract_type",
      // Frozen on the settlement at generation — not the driver's contract today.
      header: () => <ColumnHeader label="Contract" />,
      cell: ({ row }) => (
        <MutedCell
          value={
            row.original.contract_type
              ? getDriverContractIndicatorLabel(row.original.contract_type)
              : null
          }
        />
      ),
      size: 170,
      minSize: 130,
    },
    {
      id: "rate",
      accessorFn: (row) => row.rate_value ?? "",
      header: () => <ColumnHeader label="Rate" />,
      cell: ({ row }) => <MutedCell value={contractRateLabel(row.original)} />,
      size: 200,
      minSize: 120,
    },
    {
      id: "total_trips",
      accessorKey: "total_trips",
      header: () => <ColumnHeader label="Trips" />,
      cell: ({ row }) => <span className="tabular-nums">{row.original.total_trips}</span>,
      size: 96,
      minSize: 90,
    },
    {
      id: "total_miles",
      accessorKey: "total_miles",
      header: () => <ColumnHeader label="Miles" />,
      cell: ({ row }) => (
        <span className="tabular-nums">{formatApMiles(row.original.total_miles)}</span>
      ),
      size: 110,
      minSize: 90,
    },
    // Billed first, then the parts of Earnings: linehaul + accessorials + other pay.
    earningsPartColumn("load_pay", "Load gross"),
    earningsPartColumn("total_trip_gross", "Linehaul pay"),
    earningsPartColumn("accessories", "Accessorials"),
    earningsPartColumn("other_pays", "Other pay"),
    {
      id: "total_gross",
      accessorKey: "total_gross",
      // Named as the backend's query-config labels them (`total_gross` → Earnings).
      header: () => <ColumnHeader label="Earnings" />,
      cell: ({ row }) => (
        <span className="tabular-nums">{formatApMoney(row.original.total_gross)}</span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "total_deductions",
      accessorKey: "total_deductions",
      header: () => <ColumnHeader label="Deductions" />,
      cell: ({ row }) => (
        <span className="tabular-nums text-muted-foreground">
          {formatApMoney(row.original.total_deductions)}
        </span>
      ),
      size: 140,
      minSize: 120,
    },
    {
      id: "total_net",
      accessorKey: "total_net",
      // `total_net` → Payout, as the query-config labels it.
      header: () => <ColumnHeader label="Payout" />,
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">{formatApMoney(row.original.total_net)}</span>
      ),
      // Net absorbs the leftover width (Figma 736:16510) so Actions sits flush at
      // the right edge — no trailing empty column.
      meta: { grow: true },
      size: 120,
      minSize: 100,
    },
    {
      id: "settled_at",
      accessorKey: "settled_at",
      header: () => <ColumnHeader label="Settled at" />,
      cell: ({ row }) => <MutedCell value={formatApDate(row.original.settled_at)} />,
      size: 130,
      minSize: 110,
    },
    {
      id: "created_at",
      accessorKey: "created_at",
      header: () => <ColumnHeader label="Created" />,
      cell: ({ row }) => <MutedCell value={formatApDate(row.original.created_at)} />,
      size: 130,
      minSize: 110,
    },
    {
      id: "updated_at",
      accessorKey: "updated_at",
      header: () => <ColumnHeader label="Updated" />,
      cell: ({ row }) => <MutedCell value={formatApDate(row.original.updated_at)} />,
      size: 130,
      minSize: 110,
    },
    {
      id: "actions",
      header: () => <ColumnHeader label="Actions" />,
      cell: ({ row }) => <ActionsCell row={row.original} actions={actions} />,
      size: 140,
      minSize: 130,
      enableHiding: false,
      enableSorting: false,
    },
  ];
}
