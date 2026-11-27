"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { TollDeviceAssignmentRead } from "@/shared/api/generated/models";
import { DataGridTable } from "@/shared/ui/data-grid-table";

import {
  useTollDeviceAssignmentsQuery,
  type TollDeviceAssignmentScope,
} from "../hooks/use-toll-device-detail-query";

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

const deviceLabel = (assignment: TollDeviceAssignmentRead): string =>
  assignment.device.nickname || assignment.device.device_number;

const Text = ({ value }: { value: string | null | undefined }) =>
  value && value.trim() ? (
    <span className="truncate" title={value}>
      {value}
    </span>
  ) : (
    <span className="text-label-tertiary">—</span>
  );

const columns: ColumnDef<TollDeviceAssignmentRead>[] = [
  {
    id: "device",
    header: "Transponder",
    accessorFn: (row) => deviceLabel(row),
    cell: ({ row }) => <Text value={deviceLabel(row.original)} />,
  },
  {
    id: "truck",
    header: "Truck",
    accessorFn: (row) => row.truck?.truck_number ?? "",
    cell: ({ row }) => <Text value={row.original.truck?.truck_number} />,
  },
  {
    id: "driver",
    // A tag mounts on a truck; the driver is set only when one is linked
    // directly, so this column is empty more often than not.
    header: "Driver",
    accessorFn: (row) => row.driver?.name ?? "",
    cell: ({ row }) => <Text value={row.original.driver?.name} />,
  },
  {
    id: "valid_from",
    header: "From",
    accessorKey: "valid_from",
    cell: ({ row }) => <Text value={formatDate(row.original.valid_from)} />,
  },
  {
    id: "valid_to",
    header: "To",
    accessorKey: "valid_to",
    cell: ({ row }) => (
      <Text value={row.original.valid_to ? formatDate(row.original.valid_to) : "Present"} />
    ),
  },
  {
    id: "note",
    header: "Note",
    accessorKey: "note",
    cell: ({ row }) => <Text value={row.original.note} />,
  },
];

export interface TollDeviceAssignmentTableProps {
  scope: TollDeviceAssignmentScope;
}

/**
 * Mount history as a table — the truck page's wide column, beside the two
 * transaction tables. The transponder page's rail shows the same rows as a
 * timeline; both read one filterable list from whichever end the host holds.
 */
export function TollDeviceAssignmentTable({ scope }: TollDeviceAssignmentTableProps) {
  const { rows, isLoading } = useTollDeviceAssignmentsQuery(scope);

  return (
    <DataGridTable
      tableId={`toll-device-assignments-${scope.by}`}
      autoHeight
      compactLayout
      flushToolbar
      renderToolbar={() => null}
      columns={columns}
      data={rows}
      getRowId={(row) => row.uuid}
      isLoading={isLoading}
      emptyState={
        scope.by === "device"
          ? "This transponder has never been mounted."
          : scope.by === "truck"
            ? "This truck has never carried a transponder."
            : "No transponder has been linked to this driver."
      }
    />
  );
}
