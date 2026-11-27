"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { Truck, User } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { IconEdit02, IconTrash01 } from "@/shared/ui/icons";
import type { FuelCardRead } from "@/shared/api/generated/models";

import { FuelCardChip } from "./fuel-card-chip";
import { FuelCardStatusBadge } from "./fuel-card-status-badge";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "2-digit",
  year: "numeric",
});

const formatDate = (value: string | null | undefined): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
};

const HolderCell = ({ card }: { card: FuelCardRead }) => {
  if (card.assigned_to === "driver" && card.current_driver) {
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        <User className="h-3.5 w-3.5 shrink-0 opacity-60" />
        <span className="truncate">{card.current_driver.full_name ?? "Driver"}</span>
      </span>
    );
  }
  if (card.assigned_to === "truck" && card.current_truck) {
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        <Truck className="h-3.5 w-3.5 shrink-0 opacity-60" />
        <span className="truncate">Truck {card.current_truck.truck_number ?? "—"}</span>
      </span>
    );
  }
  return <span className="text-label-tertiary">Unassigned</span>;
};

/** Circular pill buttons (Figma 1083:62735) — subtle filled discs, right-aligned. */
const pillClass =
  "size-[30px] shrink-0 cursor-pointer rounded-full border border-line bg-surface-secondary text-label-secondary hover:bg-surface-tertiary hover:text-label";

const ActionsCell = ({
  card,
  canUpdate,
  canDelete,
  onEdit,
  onDelete,
}: {
  card: FuelCardRead;
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: (card: FuelCardRead) => void;
  onDelete: (card: FuelCardRead) => void;
}) => {
  const cardLabel =
    card.nickname?.trim() || `card •••• ${card.last4 ?? card.card_number.slice(-4)}`;
  return (
    <div className="flex w-full items-center justify-end gap-2">
      {canUpdate ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={pillClass}
          onClick={(event) => {
            event.stopPropagation();
            onEdit(card);
          }}
          aria-label={`Edit ${cardLabel}`}
          title="Edit"
        >
          <IconEdit02 className="size-4" aria-hidden />
        </Button>
      ) : null}
      {canDelete ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={pillClass}
          onClick={(event) => {
            event.stopPropagation();
            onDelete(card);
          }}
          aria-label={`Delete ${cardLabel}`}
          title="Delete"
        >
          <IconTrash01 className="size-4" aria-hidden />
        </Button>
      ) : null}
    </div>
  );
};

export interface FuelCardColumnActions {
  /** RBAC `fuel_card:update` / `:delete` — computed by the table. */
  canUpdate: boolean;
  canDelete: boolean;
  /** Open the card's edit dialog. */
  onEdit: (card: FuelCardRead) => void;
  /** Stage the delete confirmation for a card. */
  onDelete: (card: FuelCardRead) => void;
}

/** Fuel cards grid (Figma 1083:62694): nickname → card → status → holder →
 *  chargeback → added, with a trailing edit/delete action rail. */
export function getFuelCardColumns({
  canUpdate,
  canDelete,
  onEdit,
  onDelete,
}: FuelCardColumnActions): ColumnDef<FuelCardRead>[] {
  return [
    {
      id: "nickname",
      accessorKey: "nickname",
      header: "Nickname",
      cell: ({ row }) => (
        <span className="truncate">
          {row.original.nickname?.trim() ? row.original.nickname : "—"}
        </span>
      ),
      size: 140,
      minSize: 120,
      enableHiding: false,
    },
    {
      id: "card_number",
      accessorKey: "card_number",
      header: "Card",
      cell: ({ row }) => (
        <FuelCardChip
          cardNumber={row.original.card_number}
          last4={row.original.last4}
          network={row.original.network}
        />
      ),
      size: 200,
      minSize: 150,
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <FuelCardStatusBadge status={row.original.status} />,
      size: 160,
      minSize: 110,
    },
    {
      id: "holder",
      header: "Holder",
      cell: ({ row }) => <HolderCell card={row.original} />,
      size: 240,
      minSize: 150,
      enableSorting: false,
    },
    {
      id: "billable",
      accessorKey: "billable",
      header: "Chargeback",
      cell: ({ row }) =>
        row.original.billable ? (
          <span>Driver pays</span>
        ) : (
          <span className="text-label-tertiary">Company cost</span>
        ),
      size: 240,
      minSize: 120,
    },
    {
      id: "created_at",
      accessorKey: "created_at",
      header: "Added",
      cell: ({ row }) => formatDate(row.original.created_at),
      // Added absorbs the leftover width so Actions sits flush at the right edge.
      meta: { grow: true },
      size: 160,
      minSize: 120,
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <ActionsCell
          card={row.original}
          canUpdate={canUpdate}
          canDelete={canDelete}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ),
      size: 110,
      minSize: 100,
      enableHiding: false,
      enableSorting: false,
    },
  ];
}
