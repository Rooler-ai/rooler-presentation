import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { CellActions, ProgressCell } from "@/shared/ui";

import { formatApDate, formatApMoney } from "../lib/formatters";
import { formatBalanceOwner, type BalanceRow } from "../model/driver-balance";
import { ColumnHeader } from "./column-header";
import { DriverBalanceStatusBadgeMenu } from "./driver-balance-status-badge-menu";

const Money = ({ value }: { value: string | null }) => (
  <span className="font-medium tabular-nums">{formatApMoney(value)}</span>
);

/** "Jul 06, 2026 – Jul 12, 2026" / "Jul 06, 2026 – Present" for the balance's life span. */
const formatBalancePeriod = (openedAt: string | null, closedAt: string | null): string => {
  if (!openedAt) return "—";
  return `${formatApDate(openedAt)} – ${closedAt ? formatApDate(closedAt) : "Present"}`;
};

export interface DriverBalanceColumnActions {
  onOpenBalance: (balanceUuid: string) => void;
  /** Open → stage the Close dialog for this balance. */
  onCloseBalance: (balanceUuid: string) => void;
  /** Closed → stage the Reopen confirm for this balance. */
  onReopenBalance: (balanceUuid: string) => void;
  /** uuid of the balance whose status mutation is in flight. */
  pendingStatusUuid?: string | null;
  /** RBAC `ap_payroll:update` — locks the Close/Reopen status menu when false. */
  canUpdate: boolean;
}

export function getDriverBalancesColumns({
  onOpenBalance,
  onCloseBalance,
  onReopenBalance,
  pendingStatusUuid,
  canUpdate,
}: DriverBalanceColumnActions): ColumnDef<BalanceRow>[] {
  return [
    {
      id: "balance_type",
      header: () => <ColumnHeader label="Type" />,
      // Humanized type + description so the client search matches what users
      // see ("security deposit"), not just the raw snake_case value.
      accessorFn: (row) => `${row.balanceType.replace(/_/g, " ")} ${row.description ?? ""}`.trim(),
      cell: ({ row }) => {
        const open = () => onOpenBalance(row.original.uuid);
        return (
          <div className="group/cell relative flex w-full min-w-0 items-center gap-2 pr-2">
            <Button
              variant="link"
              className="h-auto min-w-0 flex-1 justify-start truncate p-0 text-sm font-medium capitalize"
              onClick={open}
            >
              {row.original.balanceType.replace(/_/g, " ")}
            </Button>
            <CellActions onOpen={open} openAriaLabel="Open balance details" />
          </div>
        );
      },
      size: 180,
      minSize: 130,
      enableHiding: false,
    },
    {
      id: "owed_by",
      accessorKey: "balance",
      header: () => <ColumnHeader label="Owed by" />,
      // Derived from the sign — `direction` was a second declaration of the same
      // thing and could disagree with the number beside it.
      cell: ({ row }) => (
        <Badge variant="outline" className="font-normal">
          {formatBalanceOwner(row.original.balance, row.original.ownerKind)}
        </Badge>
      ),
      size: 150,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "progress",
      header: () => <ColumnHeader label="Progress" />,
      cell: ({ row }) => (
        // `installments_applied` ships on the balance itself (BAC-281) — no
        // extra installments request needed.
        <ProgressCell
          size="md"
          done={row.original.installmentsApplied}
          total={row.original.totalInstallments ?? 0}
        />
      ),
      size: 200,
      minSize: 150,
      enableSorting: false,
    },
    {
      id: "period",
      header: () => <ColumnHeader label="Pay period" />,
      cell: ({ row }) => (
        <span className="tabular-nums text-label-secondary">
          {formatBalancePeriod(row.original.openedAt, row.original.closedAt)}
        </span>
      ),
      size: 210,
      minSize: 170,
      enableSorting: false,
    },
    {
      id: "balance",
      header: () => <ColumnHeader label="Balance" />,
      cell: ({ row }) => (
        <span className="font-semibold tabular-nums">{formatApMoney(row.original.balance)}</span>
      ),
      size: 130,
      minSize: 100,
    },
    {
      id: "opening_balance",
      accessorKey: "openingBalance",
      header: () => <ColumnHeader label="Opening" />,
      // Where the account started. Without it a new balance and a fully-repaid
      // one both read 0 debited / 0 credited, and only the balance tells them apart.
      // Shown as the positive figure; the column id stays the signed field, which
      // is what the endpoint sorts and filters by.
      cell: ({ row }) => (
        <span className="tabular-nums text-label-secondary">
          {formatApMoney(row.original.openingAmount)}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "target_balance",
      accessorKey: "targetBalance",
      header: () => <ColumnHeader label="Target" />,
      // Where the account stops: 0 pays a loan down to nothing, 2500 fills an
      // escrow to $2,500. Positive either way — the Refundable column says which.
      cell: ({ row }) => (
        <span className="tabular-nums text-label-secondary">
          {formatApMoney(row.original.targetAmount)}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "total_debited",
      header: () => <ColumnHeader label="Debited" />,
      cell: ({ row }) => <Money value={row.original.totalDebited} />,
      size: 130,
      minSize: 100,
    },
    {
      id: "total_credited",
      header: () => <ColumnHeader label="Credited" />,
      cell: ({ row }) => <Money value={row.original.totalCredited} />,
      size: 130,
      minSize: 100,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <DriverBalanceStatusBadgeMenu
          status={row.original.status}
          onClose={() => onCloseBalance(row.original.uuid)}
          onReopen={() => onReopenBalance(row.original.uuid)}
          isPending={!canUpdate || pendingStatusUuid === row.original.uuid}
        />
      ),
      size: 130,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "created_at",
      header: () => <ColumnHeader label="Created" />,
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {formatApDate(row.original.createdAt)}
        </span>
      ),
      size: 130,
      minSize: 100,
    },
  ];
}
