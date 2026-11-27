"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { FuelCardAssignmentRead } from "@/shared/api/generated/models";
import { DataGridTable } from "@/shared/ui/data-grid-table";

import {
  useFuelCardAssignmentsQuery,
  type FuelCardAssignmentScope,
} from "../hooks/use-fuel-card-detail-query";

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

/** Nickname first, as everywhere a card is named; the last four otherwise. */
const cardLabel = (assignment: FuelCardAssignmentRead): string => {
  const { nickname, last4, card_number } = assignment.card;
  if (nickname) return nickname;
  return last4 ? `•••• ${last4}` : card_number;
};

const holderLabel = (assignment: FuelCardAssignmentRead): string => {
  if (assignment.assigned_to === "driver") return assignment.driver?.full_name ?? "Driver";
  return `Truck ${assignment.truck?.truck_number ?? "—"}`;
};

const Text = ({ value }: { value: string | null | undefined }) =>
  value && value.trim() ? (
    <span className="truncate" title={value}>
      {value}
    </span>
  ) : (
    <span className="text-label-tertiary">—</span>
  );

const columns: ColumnDef<FuelCardAssignmentRead>[] = [
  {
    id: "card",
    header: "Card",
    accessorFn: (row) => cardLabel(row),
    cell: ({ row }) => <Text value={cardLabel(row.original)} />,
  },
  {
    id: "holder",
    header: "Held by",
    accessorFn: (row) => holderLabel(row),
    cell: ({ row }) => <Text value={holderLabel(row.original)} />,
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
    // An open window is the standing assignment, which reads better as a word
    // than as an empty cell.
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

export interface FuelCardAssignmentTableProps {
  scope: FuelCardAssignmentScope;
}

/**
 * Card-holder history as a table — the detail pages' wide column, where every
 * other block is a table too. The rail's `FuelCardAssignmentHistory` shows the
 * same rows as a timeline; both read one filterable list from whichever end
 * the host is holding.
 */
export function FuelCardAssignmentTable({ scope }: FuelCardAssignmentTableProps) {
  const { rows, isLoading } = useFuelCardAssignmentsQuery(scope);

  return (
    <DataGridTable
      // Per-scope id: the same columns, but saved widths follow the page.
      tableId={`fuel-card-assignments-${scope.by}`}
      autoHeight
      compactLayout
      flushToolbar
      renderToolbar={() => null}
      columns={columns}
      data={rows}
      getRowId={(row) => row.uuid}
      isLoading={isLoading}
      emptyState={
        scope.by === "card"
          ? "This card has never been handed out."
          : scope.by === "driver"
            ? "This driver has never been given a card."
            : "This truck has never carried a card."
      }
    />
  );
}
