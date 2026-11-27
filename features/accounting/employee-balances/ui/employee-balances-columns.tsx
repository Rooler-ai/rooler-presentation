import { formatDate, formatMoney, formatServerDate } from "@/shared/lib/format";
import { CellActions, companyColumn } from "@/shared/ui";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import {
  canReopenEmployeeBalance,
  formatInstallmentsLeft,
  isOwnEmployeeBalance,
  type EmployeeBalanceRow,
} from "../model/employee-balance";
import { EmployeeBalanceStatusBadge } from "./employee-balance-status-badge";
import { EmployeeBalanceStatusBadgeMenu } from "./employee-balance-status-badge-menu";

const Money = ({ value }: { value: string | null }) => (
  <span className="font-medium tabular-nums">{formatMoney(value)}</span>
);

/** "Jul 06, 2026 – Jul 12, 2026" / "Jul 06, 2026 – Present" for the balance's life span. */
const formatBalancePeriod = (openedOn: string | null, closedAt: string | null): string => {
  if (!openedOn) return "—";
  return `${formatDate(openedOn)} – ${closedAt ? formatServerDate(closedAt) : "Present"}`;
};

export interface EmployeeBalanceColumnActions {
  onOpenBalance: (balanceUuid: string) => void;
  /** Open → stage the Close confirm for this balance. */
  onCloseBalance: (balanceUuid: string) => void;
  /** Closed → stage the Reopen confirm for this balance. */
  onReopenBalance: (balanceUuid: string) => void;
  /** uuid of the balance whose status change is in flight. */
  pendingStatusUuid?: string | null;
  /** RBAC `employee_pay:update` — without it the status is a plain badge, no menu. */
  canUpdate: boolean;
  /** The signed-in user: their own balance is read-only to them (`403 self_pay`). */
  viewerUuid?: string | null;
  /** Several companies are shown — the rows say whose books the balance is on. */
  showCompany: boolean;
}

export function getEmployeeBalancesColumns({
  onOpenBalance,
  onCloseBalance,
  onReopenBalance,
  pendingStatusUuid,
  canUpdate,
  viewerUuid,
  showCompany,
}: EmployeeBalanceColumnActions): ColumnDef<EmployeeBalanceRow>[] {
  return [
    {
      id: "employee",
      header: "Employee",
      // Name + description, so the table's own search matches what is on screen.
      accessorFn: (row) => `${row.employeeName} ${row.description}`.trim(),
      cell: ({ row }) => {
        const open = () => onOpenBalance(row.original.uuid);
        return (
          <div className="group/cell relative flex w-full min-w-0 items-center gap-2 pr-2">
            <Button
              variant="link"
              className="h-auto min-w-0 flex-1 justify-start truncate p-0 text-sm font-medium"
              onClick={open}
            >
              {row.original.employeeName}
            </Button>
            <CellActions onOpen={open} openAriaLabel="Open balance details" />
          </div>
        );
      },
      size: 200,
      minSize: 140,
      enableHiding: false,
    },
    {
      id: "description",
      accessorKey: "description",
      header: "Description",
      cell: ({ row }) => (
        <span className="block truncate text-label-secondary" title={row.original.description}>
          {row.original.description || "—"}
        </span>
      ),
      size: 220,
      minSize: 140,
      enableSorting: false,
    },
    ...(showCompany
      ? [
          companyColumn<EmployeeBalanceRow>((row) => row.company, {
            enableSorting: false,
          }),
        ]
      : []),
    {
      id: "paid_out",
      accessorKey: "paidOut",
      header: "Paid out",
      // Whether the company handed the money over (it is on the ledger) or
      // nothing was paid for the debt.
      cell: ({ row }) => (
        <Badge variant="outline" className="font-normal">
          {row.original.paidOut ? "Paid out" : "Not paid out"}
        </Badge>
      ),
      size: 130,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "period",
      header: "Pay period",
      cell: ({ row }) => (
        <span className="tabular-nums text-label-secondary">
          {formatBalancePeriod(row.original.openedOn, row.original.closedAt)}
        </span>
      ),
      size: 210,
      minSize: 170,
      enableSorting: false,
    },
    {
      id: "balance",
      accessorKey: "balance",
      header: "Balance",
      cell: ({ row }) => (
        <span className="font-semibold tabular-nums">{formatMoney(row.original.balance)}</span>
      ),
      size: 130,
      minSize: 100,
    },
    {
      id: "pending",
      accessorKey: "pending",
      header: "Pending",
      // Installments already on statements that are not settled yet.
      cell: ({ row }) => (
        <span className="tabular-nums text-label-secondary">
          {formatMoney(row.original.pending)}
        </span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "installment_amount",
      accessorKey: "installmentAmount",
      header: "Installment",
      cell: ({ row }) => <Money value={row.original.installmentAmount} />,
      size: 130,
      minSize: 100,
    },
    {
      id: "installments_left",
      accessorKey: "installmentsLeft",
      header: "Left",
      cell: ({ row }) => (
        <span className="tabular-nums text-label-secondary">
          {formatInstallmentsLeft(row.original.installmentsLeft)}
        </span>
      ),
      size: 140,
      minSize: 110,
    },
    {
      id: "opening_balance",
      accessorKey: "openingBalance",
      header: "Opening",
      // The sum the balance was opened for.
      cell: ({ row }) => (
        <span className="tabular-nums text-label-secondary">
          {formatMoney(row.original.openingBalance)}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "total_credited",
      accessorKey: "totalCredited",
      header: "Credited",
      cell: ({ row }) => <Money value={row.original.totalCredited} />,
      size: 130,
      minSize: 100,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) =>
        canUpdate && !isOwnEmployeeBalance(row.original.employeeUuid, viewerUuid) ? (
          <EmployeeBalanceStatusBadgeMenu
            status={row.original.status}
            onClose={() => onCloseBalance(row.original.uuid)}
            onReopen={() => onReopenBalance(row.original.uuid)}
            canReopen={canReopenEmployeeBalance(row.original)}
            isPending={pendingStatusUuid === row.original.uuid}
          />
        ) : (
          <EmployeeBalanceStatusBadge status={row.original.status} />
        ),
      size: 130,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "created_at",
      accessorKey: "createdAt",
      header: "Created",
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {formatServerDate(row.original.createdAt)}
        </span>
      ),
      size: 130,
      minSize: 100,
    },
  ];
}
