"use client";

import type { ComponentType } from "react";

import type { InventoryAssetRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { OutlineStatusBadge, TruncatedText } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import {
  IconArrowNarrowRight,
  IconEdit02,
  IconRefreshCw,
  IconReverseLeft,
  IconSwitchHorizontal02,
  IconTrash01,
} from "@/shared/ui/icons";

import { formatAmount } from "../../lib/formatters";
import { signaturePresentation } from "../../model/history";
import {
  inventoryAssetActions,
  inventoryAssetStatusPresentation,
  type InventoryAssetAction,
  type InventoryTabValue,
} from "../../model/status";
import { InventoryAssetThumb } from "./inventory-asset-thumb";

const Empty = () => <span className="text-label-tertiary">—</span>;

/** The frame's 30px round pills (Figma 6614:147279): an icon alone, or a word with its icon after. */
const pillClass =
  "inline-flex h-[30px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-line bg-surface-secondary text-sm font-medium text-label outline-none hover:bg-surface-tertiary focus-visible:ring-2 focus-visible:ring-ring";

const ACTION_PILLS: Record<
  InventoryAssetAction,
  { label: string; icon: ComponentType<{ className?: string }> }
> = {
  return: { label: "Return", icon: IconReverseLeft },
  move: { label: "Move", icon: IconSwitchHorizontal02 },
  assign: { label: "Assign", icon: IconArrowNarrowRight },
  set_status: { label: "Status", icon: IconRefreshCw },
};

export interface InventoryTypeColumnHandlers {
  tab: InventoryTabValue;
  /** The driver tab's From / To (the open stint's day; "Now" while it runs). */
  withStintDates?: boolean;
  onEdit?: (asset: InventoryAssetRead) => void;
  onDelete?: (asset: InventoryAssetRead) => void;
  /** The labelled pill(s): what the status allows (`inventoryAssetActions`). */
  onAction?: (asset: InventoryAssetRead, action: InventoryAssetAction) => void;
}

const unitNumber = (asset: InventoryAssetRead): string | null =>
  asset.truck?.truck_number || asset.trailer?.trailer_number || null;

const lastUnitNumber = (asset: InventoryAssetRead): string | null =>
  asset.last_assignment?.truck?.truck_number ||
  asset.last_assignment?.trailer?.trailer_number ||
  null;

/** A name over a tertiary second line — the driver and the unit, as the frame stacks them. */
const TwoLines = ({ main, sub }: { main: React.ReactNode; sub: string | null }) => (
  <span className="flex min-w-0 flex-col gap-0.5">
    {typeof main === "string" ? (
      <TruncatedText className="text-sm/5 font-medium text-label">{main}</TruncatedText>
    ) : (
      main
    )}
    {sub ? (
      <TruncatedText className="text-xs/4 font-medium text-label-tertiary">{sub}</TruncatedText>
    ) : null}
  </span>
);

const ActionsCell = ({
  asset,
  onEdit,
  onDelete,
  onAction,
}: { asset: InventoryAssetRead } & Pick<
  InventoryTypeColumnHandlers,
  "onEdit" | "onDelete" | "onAction"
>) => {
  const stop = (event: React.MouseEvent) => event.stopPropagation();
  return (
    <div className="flex w-full items-center justify-end gap-2" onClick={stop}>
      {onEdit ? (
        <button
          type="button"
          className={cn(pillClass, "size-[30px]")}
          onClick={() => onEdit(asset)}
          aria-label={`Edit ${asset.name}`}
          title="Edit"
        >
          <IconEdit02 className="size-4" aria-hidden />
        </button>
      ) : null}
      {/* The backend refuses to delete an asset that is out (400): the bin shows only off a unit. */}
      {onDelete && asset.status !== "in_use" ? (
        <button
          type="button"
          className={cn(pillClass, "size-[30px]")}
          onClick={() => onDelete(asset)}
          aria-label={`Delete ${asset.name}`}
          title="Delete"
        >
          <IconTrash01 className="size-4" aria-hidden />
        </button>
      ) : null}
      {onAction
        ? inventoryAssetActions(asset.status).map((action) => {
            const { label, icon: Icon } = ACTION_PILLS[action];
            return (
              <button
                key={action}
                type="button"
                className={cn(pillClass, "px-3")}
                onClick={() => onAction(asset, action)}
              >
                {label}
                <Icon className="size-4" aria-hidden />
              </button>
            );
          })
        : null}
    </div>
  );
};

/**
 * The type page's columns (Figma 6614:147233 / 6626:150359): Asset (picture
 * or glyph, name, serial) · Type · Responsible (the driver and the unit; the No-assigned
 * tab's **Previous Owner** from `last_assignment`) · [From · To on the driver
 * tab] · Status · Leased to · Receipt (the open stint's e-sign state, Assigned
 * tab — a closed stint carries none) · Value · Actions. The frame's Download
 * pill is the page header's.
 */
export function getInventoryTypeColumns({
  tab,
  withStintDates = false,
  onEdit,
  onDelete,
  onAction,
}: InventoryTypeColumnHandlers): ColumnDef<InventoryAssetRead>[] {
  const assigned = tab === "assigned";
  return [
    {
      id: "asset",
      accessorKey: "name",
      header: "Asset",
      cell: ({ row }) => (
        <span className="flex min-w-0 items-center gap-2">
          <InventoryAssetThumb
            assetUuid={row.original.uuid}
            appliesTo={row.original.asset_type.applies_to}
          />
          <TwoLines main={row.original.name} sub={row.original.reference || null} />
        </span>
      ),
      size: 300,
      minSize: 220,
      meta: { grow: true },
    },
    {
      id: "asset_type",
      accessorFn: (asset) => asset.asset_type.name,
      header: "Type",
      cell: ({ row }) => <span className="truncate">{row.original.asset_type.name}</span>,
      size: 150,
      minSize: 120,
    },
    assigned
      ? ({
          id: "responsible",
          accessorFn: (asset) => asset.responsible_driver?.name ?? "",
          header: "Responsible",
          cell: ({ row }) => (
            <TwoLines
              main={
                row.original.responsible_driver?.name ?? (
                  // The backend allows an asset out with nobody responsible; the office should pick one.
                  <span className="text-sm/5 font-medium text-accent-orange">No driver</span>
                )
              }
              sub={unitNumber(row.original)}
            />
          ),
          size: 180,
          minSize: 140,
          enableSorting: false,
        } satisfies ColumnDef<InventoryAssetRead>)
      : ({
          id: "previous_owner",
          accessorFn: (asset) => asset.last_assignment?.responsible_driver?.name ?? "",
          header: "Previous Owner",
          cell: ({ row }) =>
            row.original.last_assignment ? (
              <TwoLines
                main={row.original.last_assignment.responsible_driver?.name ?? <Empty />}
                sub={lastUnitNumber(row.original)}
              />
            ) : (
              <Empty />
            ),
          size: 180,
          minSize: 140,
          enableSorting: false,
        } satisfies ColumnDef<InventoryAssetRead>),
    ...(withStintDates
      ? [
          {
            id: "from",
            accessorFn: (asset) => asset.current_assignment?.started_on ?? "",
            header: "From",
            cell: ({ row }) =>
              row.original.current_assignment ? (
                <span className="truncate">
                  {formatDate(row.original.current_assignment.started_on)}
                </span>
              ) : (
                <Empty />
              ),
            size: 140,
            minSize: 110,
            enableSorting: false,
          } satisfies ColumnDef<InventoryAssetRead>,
          {
            id: "to",
            header: "To",
            // An open stint has no end; a closed one is on the history.
            cell: ({ row }) => (row.original.current_assignment ? <span>Now</span> : <Empty />),
            size: 100,
            minSize: 80,
            enableSorting: false,
          } satisfies ColumnDef<InventoryAssetRead>,
        ]
      : []),
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const { label, color } = inventoryAssetStatusPresentation(row.original.status);
        return <OutlineStatusBadge wide label={<span style={{ color }}>{label}</span>} />;
      },
      size: 140,
      minSize: 110,
    },
    {
      id: "company",
      accessorFn: (asset) => asset.company?.name ?? "",
      header: "Leased to",
      cell: ({ row }) =>
        row.original.company ? (
          <span className="truncate">{row.original.company.name}</span>
        ) : (
          <span className="text-label-tertiary">Stock / Org</span>
        ),
      size: 170,
      minSize: 120,
    },
    ...(assigned
      ? [
          {
            id: "receipt",
            header: "Receipt",
            cell: ({ row }) => {
              const state = signaturePresentation(
                row.original.current_assignment?.receipt_signature,
              );
              return state ? (
                <OutlineStatusBadge
                  wide
                  label={<span style={{ color: state.color }}>{state.label}</span>}
                />
              ) : (
                <Empty />
              );
            },
            size: 130,
            minSize: 110,
            enableSorting: false,
          } satisfies ColumnDef<InventoryAssetRead>,
        ]
      : []),
    {
      id: "amount",
      accessorFn: (asset) => (asset.amount ? Number(asset.amount) : null),
      header: "Value",
      cell: ({ row }) =>
        row.original.amount ? (
          <span className="tabular-nums">{formatAmount(row.original.amount)}</span>
        ) : (
          <Empty />
        ),
      size: 130,
      minSize: 100,
    },
    ...(onEdit || onDelete || onAction
      ? [
          {
            id: "actions",
            header: "Actions",
            cell: ({ row }) => (
              <ActionsCell
                asset={row.original}
                onEdit={onEdit}
                onDelete={onDelete}
                onAction={onAction}
              />
            ),
            // The widest row of the tab: Assigned = ✎ · Return · Move, No assigned =
            // ✎ · 🗑 · Assign · Status. Narrower, the pills spill over Value.
            size: assigned ? 290 : 310,
            minSize: assigned ? 290 : 310,
            enableHiding: false,
            enableSorting: false,
            // Pinned to the right rail; reordering stays on so the header keeps its
            // grip like every other column in the frame (6614:147266).
            meta: { pinRight: true, disableUserPinLeft: true },
          } satisfies ColumnDef<InventoryAssetRead>,
        ]
      : []),
  ];
}
