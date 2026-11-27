"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import {
  Barcode,
  Building2,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CircleDollarSign,
  Gauge,
  Hash,
  History,
  Link2,
  Milestone,
  Nfc,
  RectangleHorizontal,
  Scale,
  SlidersHorizontal,
  Tag,
  Truck,
  Upload,
  User,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { StatementCell, companyColumn } from "@/shared/ui";
import { IconBuilding07, IconEdit02, IconTrash01 } from "@/shared/ui/icons";
import type { TollTransactionRead } from "@/shared/api/generated/models";

import {
  formatAgency,
  formatDate,
  formatDateTime,
  formatMoney,
  formatPlate,
  formatPlazas,
} from "../lib/formatters";
import { TOLL_PROVIDER_LABELS } from "../model/labels";
import { TollAttributionBadge, TollChargebackBadge } from "./toll-badges";

/**
 * `showIcons` is per-table: the design-refresh header is the drag dots plus a
 * plain label, matching Fuel > Transactions.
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

/** Sortable numeric value behind a decimal-string money field. */
const numeric = (value: string | null | undefined): number | null =>
  value === null || value === undefined || value === "" || Number.isNaN(Number(value))
    ? null
    : Number(value);

/** `billable_override`: true = bill the driver, false = waive, null = follow the contract. */
const OVERRIDE_LABELS = { bill: "Bill driver", waive: "Waive" } as const;

/** Plain text cell that falls back to a muted dash. */
const Text = ({ value, mono = false }: { value: string | null | undefined; mono?: boolean }) =>
  value && value.trim() ? (
    <span className={mono ? "truncate font-mono text-xs" : "truncate"} title={value}>
      {value}
    </span>
  ) : (
    <Empty />
  );

/** Circular pill buttons — subtle filled discs, right-aligned. */
const pillClass =
  "size-[30px] shrink-0 cursor-pointer rounded-full border border-line bg-surface-secondary text-label-secondary hover:bg-surface-tertiary hover:text-label";

/**
 * Edit corrects which truck the crossing belongs to and who pays; the crossing's
 * own fields are a provider statement line with no update endpoint. Void
 * soft-deletes it.
 *
 * `stopPropagation` matters: the row itself opens the detail modal.
 */
const ActionsCell = ({
  toll,
  onAssign,
  onEdit,
  onDelete,
}: {
  toll: TollTransactionRead;
  onAssign?: (toll: TollTransactionRead) => void;
  onEdit?: (toll: TollTransactionRead) => void;
  onDelete?: (toll: TollTransactionRead) => void;
}) => {
  const label = `the ${formatMoney(toll.toll_charge, toll.currency)} toll at ${formatAgency(toll)}`;
  return (
    <div className="flex w-full items-center justify-end gap-2">
      {/* Only a company-less, uncharged row can be filed — a charged one
          answers 409, and an assigned one is not in the queue. */}
      {onAssign && toll.company == null && !toll.charged ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={pillClass}
          onClick={(event) => {
            event.stopPropagation();
            onAssign(toll);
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
            onEdit(toll);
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
            onDelete(toll);
          }}
          aria-label={`Void ${label}`}
          title="Void toll"
        >
          <IconTrash01 className="size-4" aria-hidden />
        </Button>
      ) : null}
    </div>
  );
};

export interface TollColumnActions {
  /** Lead each header with its icon. Off for the design-refresh table. */
  showHeaderIcons?: boolean;
  /** Open the toll's edit dialog. */
  onEdit?: (toll: TollTransactionRead) => void;
  /** Stage the void confirmation. */
  onDelete?: (toll: TollTransactionRead) => void;
  /**
   * Open the Assign dialog. The pill shows only on a company-less, uncharged
   * toll; withholding the handler (RBAC, read-only hosts) drops it.
   */
  onAssign?: (toll: TollTransactionRead) => void;
}

/**
 * Every field `TollTransactionRead` carries gets a column — the endpoint returns
 * the whole crossing (provider ids, both plazas, transponder, cost centre, audit
 * stamps) and operators reconcile against all of it. Column visibility is
 * user-owned and persisted per table, so the long tail can be hidden per seat
 * without hiding it for everyone.
 *
 * Fields with no column of their own are the ones already rendered inside a
 * composite cell: `toll_agency_state` (in Agency), `entry_plaza`/`exit_plaza`
 * (in Plaza), `plate_state` (in Plate) and `currency` (in every money cell).
 * `toll_agency_code` does get one — it is only a *fallback* inside Agency, so it
 * is invisible whenever `toll_agency` is set.
 */
export function getTollColumns({
  showHeaderIcons = true,
  onEdit,
  onDelete,
  onAssign,
}: TollColumnActions = {}): ColumnDef<TollTransactionRead>[] {
  const ColumnHeader = (props: { icon: LucideIcon; label: string }) => (
    <HeaderLabel {...props} showIcons={showHeaderIcons} />
  );

  return [
    {
      id: "entry_at",
      accessorKey: "entry_at",
      header: () => <ColumnHeader icon={CalendarDays} label="Crossed" />,
      // Date only — the gantry's clock time lives in Exited and the detail panel.
      cell: ({ row }) => (
        <span className="truncate font-medium">
          {formatDate(row.original.entry_at ?? row.original.exit_at ?? row.original.post_date)}
        </span>
      ),
      size: 150,
      minSize: 120,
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
      id: "toll_agency",
      accessorKey: "toll_agency",
      header: () => <ColumnHeader icon={Building2} label="Agency" />,
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col leading-tight">
          <span className="truncate">{formatAgency(row.original)}</span>
          <span className="truncate text-xs text-label-tertiary">
            {TOLL_PROVIDER_LABELS[row.original.provider] ?? row.original.provider}
          </span>
        </div>
      ),
      size: 180,
      minSize: 130,
    },
    {
      id: "provider",
      accessorKey: "provider",
      header: () => <ColumnHeader icon={Barcode} label="Provider" />,
      cell: ({ row }) => TOLL_PROVIDER_LABELS[row.original.provider] ?? row.original.provider,
      size: 140,
      minSize: 100,
    },
    {
      id: "provider_txn_id",
      accessorKey: "provider_txn_id",
      header: () => <ColumnHeader icon={Hash} label="Txn ID" />,
      cell: ({ row }) => <Text value={row.original.provider_txn_id} mono />,
      size: 170,
      minSize: 120,
    },
    {
      id: "plate_number",
      accessorKey: "plate_number",
      header: () => <ColumnHeader icon={RectangleHorizontal} label="Plate" />,
      cell: ({ row }) => (
        <span className="truncate font-mono text-sm">{formatPlate(row.original)}</span>
      ),
      size: 140,
      minSize: 110,
    },
    {
      id: "truck",
      header: () => <ColumnHeader icon={Truck} label="Truck" />,
      cell: ({ row }) =>
        row.original.truck ? (
          <span className="truncate">{row.original.truck.truck_number}</span>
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
    companyColumn<TollTransactionRead>((toll) => toll.company),
    {
      id: "provider_vehicle_number",
      accessorKey: "provider_vehicle_number",
      header: () => <ColumnHeader icon={Tag} label="Provider vehicle" />,
      cell: ({ row }) => <Text value={row.original.provider_vehicle_number} />,
      size: 160,
      minSize: 110,
    },
    {
      id: "device_number",
      accessorKey: "device_number",
      header: () => <ColumnHeader icon={Nfc} label="Transponder" />,
      cell: ({ row }) => <Text value={row.original.device_number} mono />,
      size: 160,
      minSize: 110,
    },
    {
      id: "driver",
      header: () => <ColumnHeader icon={User} label="Driver" />,
      cell: ({ row }) =>
        row.original.driver ? (
          <span className="truncate">{row.original.driver.name ?? "Driver"}</span>
        ) : (
          <Empty />
        ),
      size: 180,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "plazas",
      header: () => <ColumnHeader icon={Milestone} label="Plaza" />,
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">{formatPlazas(row.original)}</span>
      ),
      size: 240,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "toll_charge",
      accessorFn: (toll) => numeric(toll.toll_charge),
      header: () => <ColumnHeader icon={CircleDollarSign} label="Amount" />,
      cell: ({ row }) => (
        <span className="tabular-nums font-medium">
          {formatMoney(row.original.toll_charge, row.original.currency)}
        </span>
      ),
      size: 130,
      minSize: 100,
    },
    {
      id: "cost_center",
      accessorKey: "cost_center",
      header: () => <ColumnHeader icon={Wallet} label="Cost center" />,
      cell: ({ row }) => <Text value={row.original.cost_center} />,
      size: 150,
      minSize: 110,
    },
    {
      // Derived from `truck` presence — not a column the backend can sort on.
      id: "attribution",
      header: () => <ColumnHeader icon={Gauge} label="Attribution" />,
      cell: ({ row }) => <TollAttributionBadge toll={row.original} />,
      size: 130,
      minSize: 100,
      enableSorting: false,
    },
    {
      id: "charged",
      accessorKey: "charged",
      header: () => <ColumnHeader icon={Scale} label="Chargeback" />,
      cell: ({ row }) => <TollChargebackBadge toll={row.original} />,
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
    // Secondary timestamp and the agency's fallback code — useful when
    // reconciling a specific line, noise when scanning the queue, so they sit
    // behind the reconciliation columns and ahead of the audit stamps.
    {
      id: "exit_at",
      accessorKey: "exit_at",
      header: () => <ColumnHeader icon={CalendarClock} label="Exited" />,
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">
          {formatDateTime(row.original.exit_at)}
        </span>
      ),
      size: 190,
      minSize: 140,
    },
    {
      id: "toll_agency_code",
      accessorKey: "toll_agency_code",
      header: () => <ColumnHeader icon={Hash} label="Agency code" />,
      cell: ({ row }) => <Text value={row.original.toll_agency_code} mono />,
      size: 140,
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
      accessorFn: (toll) => toll.statement?.statement_number ?? null,
      header: () => <ColumnHeader icon={Link2} label="Statement" />,
      cell: ({ row }) => (
        <StatementCell charged={row.original.charged} statement={row.original.statement} />
      ),
      size: 160,
      minSize: 110,
      enableSorting: false,
    },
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
      // Updated absorbs the leftover width so the grid fills narrow viewports.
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
                toll={row.original}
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
          } satisfies ColumnDef<TollTransactionRead>,
        ]
      : []),
  ];
}
