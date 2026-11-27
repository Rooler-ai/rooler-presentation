"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { ManagerCell } from "@/entities/team";
import { cn } from "@/shared/lib/cn";
import { companyColumn, EntityLink } from "@/shared/ui";
import { StopCell } from "@/shared/ui/stop-cell";

import type { LoadRow, LoadStop } from "../../model/load";
import { formatEta, formatMiles, formatRate, formatShortDate } from "../../model/formatters";

import { LoadNumberCell } from "./load-number-cell";
import { StatusCell } from "./status-cell";
import { BrokerCell } from "./broker-cell";
import { DriversCell } from "./drivers-cell";
import { TagsCell } from "./tags-cell";
import type { LoadColumnActions } from "./types";

export type { LoadColumnActions } from "./types";

/** `LoadStop` → the primitives the shared {@link StopCell} renders — the exact street address when the brief carries one, else "City, ST". */
const stopProps = (stop: LoadStop | null) => ({
  order: stop?.order ?? null,
  address: stop?.fullAddress ?? stop?.address ?? null,
  date: formatShortDate(stop?.scheduledDate),
});

/**
 * Columns of the loads board, one per field `GET /loads` actually returns.
 *
 * RPM is the one deliberate absence: the list response has no
 * `calculated_rpm` (it is on `GET /loads/{uuid}`), and a column reading an
 * absent field renders an empty stripe rather than failing loudly.
 * Origin/Destination and the two date columns collapsed into Pickup/Delivery
 * `StopCell`s, which is exactly what `first_waypoint` / `last_waypoint` carry —
 * and the delivery badge doubles as the stop count, since `order` is 1-based.
 * ETA / miles left are for the load's CURRENT stop, not the delivery.
 */
export interface LoadColumnsOptions {
  /**
   * Adds the Company column after Status — pass `useShowCompanyColumn()`, so
   * it shows only while the selection spans several companies. A table that
   * shows one driver's or one company's loads leaves it off.
   */
  showCompany?: boolean;
}

export const getLoadColumns = (
  actions: LoadColumnActions,
  { showCompany = false }: LoadColumnsOptions = {},
): ColumnDef<LoadRow>[] => [
  {
    id: "loadNumber",
    accessorKey: "loadNumber",
    header: "Load Number",
    cell: ({ row }) => <LoadNumberCell row={row} actions={actions} />,
    size: 180,
    minSize: 160,
    enableHiding: false,
  },
  {
    id: "status",
    accessorKey: "effectiveStatus",
    header: "Status",
    cell: ({ row }) => <StatusCell row={row} />,
    size: 170,
    minSize: 150,
  },
  ...(showCompany ? [companyColumn<LoadRow>((row) => row.company)] : []),
  {
    id: "brokerName",
    accessorKey: "brokerName",
    header: "Broker",
    cell: ({ row }) => <BrokerCell row={row} actions={actions} />,
    size: 180,
    minSize: 160,
  },
  {
    id: "dispatcherName",
    accessorKey: "dispatcherName",
    header: "Dispatcher",
    cell: ({ row }) => (
      <ManagerCell
        dispatcherName={row.original.dispatcherName}
        dispatcherUuid={row.original.dispatcherId}
        team={row.original.assignedTeam}
      />
    ),
    size: 180,
    minSize: 160,
  },
  {
    id: "driverNames",
    accessorKey: "driverNames",
    header: "Drivers",
    cell: ({ row }) => <DriversCell row={row} actions={actions} />,
    size: 220,
    minSize: 200,
  },
  {
    id: "rate",
    accessorKey: "rate",
    header: "Rate",
    cell: ({ row }) => {
      const formatted = formatRate(row.original.rate);
      return formatted ? <span className="text-sm font-medium">{formatted}</span> : null;
    },
    size: 120,
    minSize: 100,
  },
  {
    id: "pickup",
    header: "Pickup",
    cell: ({ row }) => {
      const props = stopProps(row.original.pickup);
      return (
        <StopCell
          {...props}
          tone="pickup"
          onCopy={(e) => {
            e.stopPropagation();
            void actions.onCopyText(props.address ?? "", "Pickup address");
          }}
        />
      );
    },
    size: 240,
    minSize: 180,
  },
  {
    id: "delivery",
    header: "Delivery",
    cell: ({ row }) => {
      const props = stopProps(row.original.delivery);
      return (
        <StopCell
          {...props}
          tone="delivery"
          onCopy={(e) => {
            e.stopPropagation();
            void actions.onCopyText(props.address ?? "", "Delivery address");
          }}
        />
      );
    },
    size: 240,
    minSize: 180,
  },
  {
    id: "tags",
    header: "Tags",
    cell: ({ row }) => <TagsCell tags={row.original.tags} />,
    size: 190,
    minSize: 130,
  },
  {
    id: "truck",
    accessorKey: "truckNumber",
    header: "Truck",
    cell: ({ row }) =>
      row.original.truckUuid && row.original.truckNumber ? (
        <EntityLink href={actions.truckPageHref(row.original.truckUuid)}>
          {row.original.truckNumber}
        </EntityLink>
      ) : (
        <span className="text-sm">{row.original.truckNumber}</span>
      ),
    size: 120,
    minSize: 100,
  },
  {
    id: "trailer",
    accessorKey: "trailerNumber",
    header: "Trailer",
    cell: ({ row }) =>
      row.original.trailerUuid && row.original.trailerNumber ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            actions.onOpenTrailer(row.original.trailerUuid);
          }}
          className="cursor-pointer truncate text-sm/5 font-medium text-primary underline [text-underline-position:from-font]"
        >
          {row.original.trailerNumber}
        </button>
      ) : (
        <span className="text-sm">{row.original.trailerNumber}</span>
      ),
    size: 120,
    minSize: 100,
  },
  {
    id: "totalMiles",
    accessorKey: "totalMiles",
    header: "Miles",
    cell: ({ row }) => {
      const { totalMiles, loadedMiles, emptyMiles } = row.original;
      const total = formatMiles(totalMiles);
      if (!total) return null;
      const hasSplit = loadedMiles !== null || emptyMiles !== null;
      return (
        <div className="flex min-w-0 flex-col">
          <span className="text-sm font-medium">{total}</span>
          {hasSplit ? (
            <span className="truncate text-xs text-label-tertiary">
              {(loadedMiles ?? 0).toLocaleString()} loaded / {(emptyMiles ?? 0).toLocaleString()}{" "}
              empty
            </span>
          ) : null}
        </div>
      );
    },
    size: 150,
    minSize: 120,
  },
  {
    id: "weight",
    accessorKey: "weight",
    header: "Weight",
    cell: ({ row }) => {
      const { weight } = row.original;
      return weight !== null ? <span className="text-sm">{weight.toLocaleString()}</span> : null;
    },
    size: 110,
    minSize: 90,
  },
  {
    id: "eta",
    accessorKey: "eta",
    header: "ETA",
    cell: ({ row }) => {
      const formatted = formatEta(row.original.eta);
      if (!formatted) return null;
      const { onTime } = row.original;
      return (
        <span className="flex items-center gap-1.5 text-sm">
          {onTime !== null ? (
            <span
              aria-hidden
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                onTime ? "bg-emerald-500" : "bg-red-500",
              )}
            />
          ) : null}
          {formatted}
        </span>
      );
    },
    size: 170,
    minSize: 150,
  },
  {
    id: "milesLeft",
    accessorKey: "milesLeft",
    header: "Miles Left",
    cell: ({ row }) => {
      const formatted = formatMiles(row.original.milesLeft);
      return formatted ? <span className="text-sm">{formatted}</span> : null;
    },
    size: 120,
    minSize: 100,
  },
  {
    id: "createdByName",
    accessorKey: "createdByName",
    header: "Created by",
    cell: ({ row }) => <span className="text-sm">{row.original.createdByName}</span>,
    size: 180,
    minSize: 160,
  },
  {
    id: "createdAt",
    accessorKey: "createdAt",
    header: "Created",
    cell: ({ row }) => <span className="text-sm">{formatShortDate(row.original.createdAt)}</span>,
    size: 130,
    minSize: 110,
  },
  {
    id: "updatedAt",
    accessorKey: "updatedAt",
    header: "Updated",
    cell: ({ row }) => <span className="text-sm">{formatShortDate(row.original.updatedAt)}</span>,
    size: 130,
    minSize: 110,
  },
];
