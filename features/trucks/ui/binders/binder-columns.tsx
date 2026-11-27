import type { BinderListItem } from "@/shared/api/generated/models";
import { EntityLink, OutlineStatusBadge } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { BINDER_TONE_PILL_CLASS, binderStatusTone } from "../../model/binder";

/** The Binders list's columns. Client-side and unsortable: the server orders gaps → expiring → complete. */
export function getBinderColumns({
  binderHref,
}: {
  /** The truck page on its Binder tab. */
  binderHref: (truckUuid: string) => string;
}): ColumnDef<BinderListItem>[] {
  return [
    {
      id: "truck",
      header: "Truck",
      accessorKey: "truck_number",
      cell: ({ row }) => (
        <EntityLink href={binderHref(row.original.truck_uuid)}>
          {row.original.truck_number}
        </EntityLink>
      ),
      size: 140,
      minSize: 110,
      enableSorting: false,
      enableHiding: false,
    },
    {
      id: "driver",
      header: "Driver",
      accessorKey: "driver_name",
      cell: ({ row }) =>
        row.original.driver_name ? (
          <span className="truncate text-sm text-label">{row.original.driver_name}</span>
        ) : (
          <span className="text-sm text-label-tertiary">Unassigned</span>
        ),
      size: 200,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "trailer",
      header: "Trailer",
      accessorKey: "trailer_number",
      cell: ({ row }) =>
        row.original.trailer_number ? (
          <span className="truncate text-sm text-label">{row.original.trailer_number}</span>
        ) : (
          <span className="text-sm text-label-tertiary">—</span>
        ),
      size: 130,
      minSize: 100,
      enableSorting: false,
    },
    {
      id: "binder",
      header: "Binder",
      accessorKey: "status",
      // The note names the missing documents — the reason the office opens the
      // row — so it wraps to two lines rather than ellipsising after a word.
      cell: ({ row }) => (
        <div className="flex min-w-0 items-center gap-2 py-1">
          <OutlineStatusBadge
            wide
            label={row.original.chip}
            className={`shrink-0 ${BINDER_TONE_PILL_CLASS[binderStatusTone(row.original.status)]}`}
          />
          <span
            className="line-clamp-2 min-w-0 text-sm/5 whitespace-normal text-label-secondary"
            title={row.original.note}
          >
            {row.original.note}
          </span>
        </div>
      ),
      size: 480,
      minSize: 300,
      enableSorting: false,
    },
    {
      id: "shown",
      header: "Shown when scanned",
      accessorKey: "shown_count",
      cell: ({ row }) => (
        <span className="text-sm text-label tabular-nums">{row.original.shown_count}</span>
      ),
      size: 170,
      minSize: 140,
      enableSorting: false,
    },
  ];
}
