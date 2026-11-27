"use client";

import type { ExternalToolCallRead } from "@/shared/api/generated/models";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { externalToolLabel, formatCallDuration } from "../../model/calls";
import { CallFrom, CallOutcomeBadge, CallTypeBadge, CallWhen } from "./external-call-cells";

const Dash = () => <span className="text-label-tertiary">—</span>;

/**
 * Spec §3.4 columns: When · Person · From · Action · Type · Result · Time.
 * Column ids match `EXTERNAL_CALL_SORT_FIELDS` (When, Action, Time sort on the
 * server). `showTime: false` drops Time on small screens.
 */
export function getExternalCallsColumns({
  showTime = true,
}: { showTime?: boolean } = {}): ColumnDef<ExternalToolCallRead>[] {
  const columns: ColumnDef<ExternalToolCallRead>[] = [
    {
      id: "created_at",
      accessorKey: "created_at",
      header: "When",
      cell: ({ row }) => <CallWhen createdAt={row.original.created_at} />,
      size: 170,
      minSize: 130,
    },
    {
      id: "user_name",
      accessorKey: "user_name",
      header: "Person",
      cell: ({ row }) =>
        row.original.user_name ? (
          <span className="truncate">{row.original.user_name}</span>
        ) : (
          <Dash />
        ),
      size: 170,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "client",
      accessorFn: (row) => row.client_name ?? row.client_id,
      header: "From",
      cell: ({ row }) => <CallFrom call={row.original} />,
      size: 120,
      minSize: 100,
      enableSorting: false,
    },
    {
      id: "tool",
      accessorKey: "tool",
      header: "Action",
      cell: ({ row }) => (
        <span className="truncate font-medium">{externalToolLabel(row.original.tool)}</span>
      ),
      size: 200,
      minSize: 140,
    },
    {
      id: "type",
      accessorFn: (row) => (row.risky ? "sensitive" : row.kind),
      header: "Type",
      cell: ({ row }) => <CallTypeBadge call={row.original} />,
      size: 110,
      minSize: 100,
      enableSorting: false,
    },
    {
      id: "outcome",
      accessorKey: "outcome",
      header: "Result",
      cell: ({ row }) => <CallOutcomeBadge outcome={row.original.outcome} />,
      size: 110,
      minSize: 100,
      enableSorting: false,
    },
  ];

  if (showTime) {
    columns.push({
      id: "duration_ms",
      accessorKey: "duration_ms",
      header: "Time",
      cell: ({ row }) => (
        <span className="truncate tabular-nums">
          {formatCallDuration(row.original.duration_ms)}
        </span>
      ),
      size: 90,
      minSize: 80,
    });
  }

  return columns;
}
