"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import {
  Banknote,
  Barcode,
  CalendarCheck,
  CalendarDays,
  CircleDollarSign,
  Coins,
  CreditCard,
  Droplets,
  Fuel,
  Gauge,
  Hash,
  History,
  Link2,
  MapPin,
  Percent,
  Receipt,
  Scale,
  SlidersHorizontal,
  Tag,
  Truck,
  Upload,
  User,
  UserCheck,
  type LucideIcon,
} from "lucide-react";

import { FUEL_CARD_NETWORK_LABELS, FUEL_PRODUCT_LABELS } from "@/entities/fuel";
import { Button } from "@/shared/ui/components/button";
import {
  CellCopyButton,
  StatementCell,
  cellActionsOverlayBase,
  companyColumn,
  copyToClipboardWithToast,
} from "@/shared/ui";
import { IconBuilding07, IconEdit02, IconTrash01 } from "@/shared/ui/icons";
import type { FuelTransactionRead } from "@/shared/api/generated/models";

import { formatDate, formatDateTime, formatGallons, formatMoney } from "../lib/formatters";
import { FuelAttributionBadge, FuelChargebackBadge } from "./fuel-transaction-badges";
import { MoneySpreadCell } from "./money-spread-cell";

/**
 * `showIcons` is per-table: the design-refresh header (Figma 1083:71135) is the
 * drag dots plus a plain label, while the standalone purchases page still leads
 * each column with its icon.
 */
const HeaderLabel = ({
  icon: Icon,
  label,
  showIcons = true,
}: {
  icon: LucideIcon;
  label: string;
  showIcons?: boolean;
}) => (
  <span className="flex items-center gap-1.5">
    {showIcons ? <Icon className="h-3.5 w-3.5 shrink-0 opacity-60" /> : null}
    {label}
  </span>
);

const Empty = () => <span className="text-label-tertiary">—</span>;

const last4 = (txn: FuelTransactionRead): string =>
  txn.card?.last4?.trim() || txn.card_number.slice(-4);

const stationLine = (txn: FuelTransactionRead): string => {
  const location = [txn.city, txn.state].filter(Boolean).join(", ");
  if (txn.station_name && location) return `${txn.station_name} — ${location}`;
  return txn.station_name || location || "—";
};

/** Sortable numeric value behind a decimal-string money field. */
const numeric = (value: string | null | undefined): number | null =>
  value === null || value === undefined || value === "" || Number.isNaN(Number(value))
    ? null
    : Number(value);

/** `billable_override`: true = bill the driver, false = waive, null = follow the contract. */
const OVERRIDE_LABELS = { bill: "Bill driver", waive: "Waive" } as const;

/** Circular pill buttons (Figma 1083:62735) — subtle filled discs, right-aligned. */
const pillClass =
  "size-[30px] shrink-0 cursor-pointer rounded-full border border-line bg-surface-secondary text-label-secondary hover:bg-surface-tertiary hover:text-label";

/**
 * Edit corrects the purchase itself; the other two writable concerns — driver
 * attribution and the chargeback override — have their own endpoints and stay
 * in the detail panel the row opens.
 *
 * `stopPropagation` matters: the row itself opens that panel.
 */
const ActionsCell = ({
  txn,
  onAssign,
  onEdit,
  onDelete,
}: {
  txn: FuelTransactionRead;
  onAssign?: (txn: FuelTransactionRead) => void;
  onEdit?: (txn: FuelTransactionRead) => void;
  onDelete?: (txn: FuelTransactionRead) => void;
}) => {
  const label = `the ${formatMoney(txn.net_amount, txn.currency)} purchase on card •••• ${last4(txn)}`;
  return (
    <div className="flex w-full items-center justify-end gap-2">
      {/* Only a company-less, uncharged row can be filed — a charged one
          answers 409, and an assigned one is not in the queue. */}
      {onAssign && txn.company == null && !txn.charged ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={pillClass}
          onClick={(event) => {
            event.stopPropagation();
            onAssign(txn);
          }}
          aria-label={`Assign ${label} to a company`}
          title="Assign to a company"
        >
          <IconBuilding07 className="size-4" aria-hidden />
        </Button>
      ) : null}
      {onEdit ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={pillClass}
          onClick={(event) => {
            event.stopPropagation();
            onEdit(txn);
          }}
          aria-label={`Edit ${label}`}
          title="Edit"
        >
          <IconEdit02 className="size-4" aria-hidden />
        </Button>
      ) : null}
      {onDelete ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={pillClass}
          onClick={(event) => {
            event.stopPropagation();
            onDelete(txn);
          }}
          aria-label={`Void ${label}`}
          title="Void purchase"
        >
          <IconTrash01 className="size-4" aria-hidden />
        </Button>
      ) : null}
    </div>
  );
};

export interface FuelTransactionColumnActions {
  /** Lead each header with its icon. Off for the design-refresh card page. */
  showHeaderIcons?: boolean;
  /** Open the purchase's edit dialog. */
  onEdit?: (txn: FuelTransactionRead) => void;
  /** Stage the void confirmation. */
  onDelete?: (txn: FuelTransactionRead) => void;
  /**
   * Open the Assign dialog. The pill shows only on a company-less, uncharged
   * purchase; withholding the handler (RBAC, read-only hosts) drops it.
   */
  onAssign?: (txn: FuelTransactionRead) => void;
}

/**
 * Every field `FuelTransactionRead` carries gets a column — the endpoint returns
 * the whole purchase (network ids, the full money breakdown, odometer, audit
 * stamps) and operators reconcile against all of it. Column visibility is
 * user-owned and persisted per table, so the long tail can be hidden per seat
 * without hiding it for everyone.
 *
 * `currency` has no column of its own: it renders inside every money cell.
 */
export function getFuelTransactionColumns({
  showHeaderIcons = true,
  onEdit,
  onDelete,
  onAssign,
}: FuelTransactionColumnActions = {}): ColumnDef<FuelTransactionRead>[] {
  const ColumnHeader = (props: { icon: LucideIcon; label: string }) => (
    <HeaderLabel {...props} showIcons={showHeaderIcons} />
  );

  /** One money field, formatted in the row's own currency. */
  const moneyColumn = (
    id: string,
    label: string,
    icon: LucideIcon,
    pick: (txn: FuelTransactionRead) => string | null | undefined,
  ): ColumnDef<FuelTransactionRead> => ({
    id,
    accessorFn: (txn) => numeric(pick(txn)),
    header: () => <ColumnHeader icon={icon} label={label} />,
    cell: ({ row }) => (
      <span className="tabular-nums">{formatMoney(pick(row.original), row.original.currency)}</span>
    ),
    size: 130,
    minSize: 100,
  });

  return [
    // Ordered by what an operator reads first when reconciling a purchase.
    // --- The event itself ---
    {
      id: "transaction_at",
      accessorKey: "transaction_at",
      header: () => <ColumnHeader icon={CalendarDays} label="Swiped" />,
      // Date only — the swipe's clock time lives in the detail panel.
      cell: ({ row }) => (
        <span className="truncate font-medium">
          {formatDate(row.original.transaction_at ?? row.original.post_date)}
        </span>
      ),
      size: 150,
      minSize: 120,
    },
    {
      id: "driver",
      header: () => <ColumnHeader icon={User} label="Driver" />,
      cell: ({ row }) =>
        row.original.driver ? (
          <span className="truncate">{row.original.driver.full_name ?? "Driver"}</span>
        ) : (
          <Empty />
        ),
      size: 180,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "net_amount",
      accessorFn: (txn) => numeric(txn.net_amount),
      header: () => <ColumnHeader icon={CircleDollarSign} label="Amount" />,
      cell: ({ row }) => (
        <MoneySpreadCell
          netAmount={row.original.net_amount}
          retailAmount={row.original.retail_amount}
          discountAmount={row.original.discount_amount}
          currency={row.original.currency}
        />
      ),
      size: 140,
      minSize: 110,
    },
    {
      id: "card_number",
      accessorKey: "card_number",
      header: () => <ColumnHeader icon={CreditCard} label="Card" />,
      // Full number, not the last four — operators cross-check these against the
      // provider portal.
      cell: ({ row }) => (
        <div className="group/cell relative flex w-full min-w-0 items-center">
          <div className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate font-mono text-sm">{row.original.card_number}</span>
            <span className="truncate text-xs text-label-tertiary">
              {FUEL_CARD_NETWORK_LABELS[row.original.provider] ?? row.original.provider}
            </span>
          </div>
          <div className={cellActionsOverlayBase}>
            <CellCopyButton
              onCopy={() => void copyToClipboardWithToast(row.original.card_number, "Card number")}
              ariaLabel="Copy card number"
            />
          </div>
        </div>
      ),
      size: 200,
      minSize: 150,
    },
    {
      id: "truck",
      header: () => <ColumnHeader icon={Truck} label="Truck" />,
      cell: ({ row }) =>
        row.original.truck ? (
          <span className="truncate">{row.original.truck.truck_number ?? "—"}</span>
        ) : (
          <Empty />
        ),
      size: 110,
      minSize: 80,
      enableSorting: false,
    },
    // The company the row is filed under; `null` = "Unassigned" (such a row
    // can't be charged or resolved until it is filed — the Attribution
    // column says so too). Hosts include it only under several companies.
    companyColumn<FuelTransactionRead>((txn) => txn.company),
    {
      id: "station",
      header: () => <ColumnHeader icon={MapPin} label="Station" />,
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">{stationLine(row.original)}</span>
      ),
      size: 240,
      minSize: 140,
      enableSorting: false,
    },
    // --- Reconciliation state: the workflow this queue exists for ---
    {
      // Both are derived now — `driver` presence and `charged`/`billable` — so
      // neither column sorts on a column the backend has.
      id: "attribution",
      header: () => <ColumnHeader icon={UserCheck} label="Attribution" />,
      cell: ({ row }) => <FuelAttributionBadge txn={row.original} />,
      size: 130,
      minSize: 100,
      enableSorting: false,
    },
    {
      id: "charged",
      accessorKey: "charged",
      header: () => <ColumnHeader icon={Scale} label="Chargeback" />,
      cell: ({ row }) => <FuelChargebackBadge txn={row.original} />,
      size: 150,
      minSize: 110,
    },
    {
      id: "billable",
      accessorKey: "billable",
      header: () => <ColumnHeader icon={CircleDollarSign} label="Who pays" />,
      cell: ({ row }) => (row.original.billable ? "Driver" : "Company"),
      size: 120,
      minSize: 90,
    },
    {
      id: "billable_override",
      accessorKey: "billable_override",
      header: () => <ColumnHeader icon={SlidersHorizontal} label="Override" />,
      cell: ({ row }) =>
        row.original.billable_override == null ? (
          <span className="text-label-tertiary">Contract</span>
        ) : (
          OVERRIDE_LABELS[row.original.billable_override ? "bill" : "waive"]
        ),
      size: 130,
      minSize: 100,
    },
    {
      // Replaces the old `charge_line_uuid`: the backend now names the driver
      // payroll statement the charge landed on, which is the thing an operator
      // can actually look up — a raw charge-line id was never actionable.
      //
      // Supersedes the interim fix in fb51e7e6, which rendered the number with a
      // uuid fallback: `StatementCell` also distinguishes "charged, not settled
      // yet" from "not charged", and links to the settlement.
      id: "statement",
      accessorFn: (txn) => txn.statement?.statement_number ?? null,
      header: () => <ColumnHeader icon={Link2} label="Statement" />,
      cell: ({ row }) => (
        <StatementCell charged={row.original.charged} statement={row.original.statement} />
      ),
      size: 160,
      minSize: 110,
      enableSorting: false,
    },
    // --- What was bought ---
    {
      id: "product",
      accessorKey: "product",
      header: () => <ColumnHeader icon={Fuel} label="Product" />,
      cell: ({ row }) => FUEL_PRODUCT_LABELS[row.original.product] ?? row.original.product,
      size: 140,
      minSize: 100,
    },
    {
      id: "quantity",
      accessorFn: (txn) => numeric(txn.quantity),
      header: () => <ColumnHeader icon={Droplets} label="Qty" />,
      cell: ({ row }) => (
        <span className="tabular-nums">{formatGallons(row.original.quantity)}</span>
      ),
      size: 110,
      minSize: 90,
    },
    moneyColumn("unit_price", "$ / gal", Tag, (txn) => txn.unit_price),
    // --- The breakdown behind Amount ---
    moneyColumn("retail_amount", "Pump total", Receipt, (txn) => txn.retail_amount),
    moneyColumn("discount_amount", "Discount", Percent, (txn) => txn.discount_amount),
    moneyColumn("fee_amount", "Fees", Banknote, (txn) => txn.fee_amount),
    moneyColumn("misc_amount", "Misc", Coins, (txn) => txn.misc_amount),
    // --- Provenance and identifiers ---
    {
      id: "provider",
      accessorKey: "provider",
      header: () => <ColumnHeader icon={Barcode} label="Network" />,
      cell: ({ row }) => FUEL_CARD_NETWORK_LABELS[row.original.provider] ?? row.original.provider,
      size: 140,
      minSize: 100,
    },
    {
      id: "provider_txn_id",
      accessorKey: "provider_txn_id",
      header: () => <ColumnHeader icon={Hash} label="Txn ID" />,
      cell: ({ row }) =>
        row.original.provider_txn_id ? (
          <span className="truncate font-mono text-xs" title={row.original.provider_txn_id}>
            {row.original.provider_txn_id}
          </span>
        ) : (
          <Empty />
        ),
      size: 170,
      minSize: 120,
    },
    {
      id: "transfer_code",
      accessorKey: "transfer_code",
      header: () => <ColumnHeader icon={Hash} label="Transfer code" />,
      cell: ({ row }) =>
        row.original.transfer_code ? (
          <span className="truncate font-mono text-xs">{row.original.transfer_code}</span>
        ) : (
          <Empty />
        ),
      size: 150,
      minSize: 110,
    },
    {
      id: "post_date",
      accessorKey: "post_date",
      header: () => <ColumnHeader icon={CalendarCheck} label="Posted" />,
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">{formatDate(row.original.post_date)}</span>
      ),
      size: 150,
      minSize: 120,
    },
    {
      id: "odometer",
      accessorKey: "odometer",
      header: () => <ColumnHeader icon={Gauge} label="Odometer" />,
      cell: ({ row }) =>
        row.original.odometer != null ? (
          <span className="tabular-nums">{row.original.odometer.toLocaleString("en-US")}</span>
        ) : (
          <Empty />
        ),
      size: 120,
      minSize: 90,
    },
    // --- Audit stamps ---
    {
      id: "created_at",
      accessorKey: "created_at",
      header: () => <ColumnHeader icon={Upload} label="Imported" />,
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">
          {formatDateTime(row.original.created_at)}
        </span>
      ),
      size: 190,
      minSize: 140,
    },
    {
      id: "updated_at",
      accessorKey: "updated_at",
      header: () => <ColumnHeader icon={History} label="Updated" />,
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">
          {formatDateTime(row.original.updated_at)}
        </span>
      ),
      // Updated absorbs the leftover width so Actions sits flush at the right edge.
      meta: { grow: true },
      size: 190,
      minSize: 140,
    },
    ...(onEdit || onDelete || onAssign
      ? [
          {
            id: "actions",
            header: "Actions",
            cell: ({ row }) => (
              <ActionsCell
                txn={row.original}
                onAssign={onAssign}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ),
            // Room for a third pill when Assign can appear.
            size: onAssign ? 150 : 110,
            minSize: onAssign ? 140 : 100,
            enableHiding: false,
            enableSorting: false,
            // Sticky at the right edge — with every field given a column the grid
            // scrolls a long way sideways, and the rail has to stay reachable.
            // Reordering/left-pinning it would defeat that, so both are off.
            meta: {
              pinRight: true,
              disableColumnReorder: true,
              disableUserPinLeft: true,
            },
          } satisfies ColumnDef<FuelTransactionRead>,
        ]
      : []),
  ];
}
