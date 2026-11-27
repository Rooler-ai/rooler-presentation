import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { Button } from "@/shared/ui/components/button";

import type { ArBatchStatus } from "@/shared/api/generated/models";
import { formatArDate, formatArMoney } from "../lib/formatters";
import type { ArBatchRow } from "../model/ar-batch";
import { cn } from "@/shared/lib/cn";
import { cellActionButtonBase } from "@/shared/ui/cell-actions/cell-action-styles";
import { companyColumn } from "@/shared/ui";

import { ArBatchNoteButton } from "./ar-batch-note-button";
import { ArBatchStatusBadge } from "./ar-batch-status-badge";

export interface ArBatchHistoryColumnActions {
  /** Drill into the batch detail view (summary bar + its loads). */
  onOpenBatch: (batchUuid: string) => void;
  /**
   * Add the batch's Company column — only while the page spans several
   * companies (`useShowCompanyColumn()`); under one it would repeat one name.
   */
  showCompany?: boolean;
}

export function getArBatchHistoryColumns({
  onOpenBatch,
  showCompany = false,
}: ArBatchHistoryColumnActions): ColumnDef<ArBatchRow>[] {
  return [
    {
      id: "reference_number",
      header: "Batch ID",
      accessorKey: "reference_number",
      cell: ({ row }) => (
        <Button
          variant="link"
          className="h-auto justify-start gap-1 p-0 text-sm font-medium"
          onClick={() => onOpenBatch(row.original.uuid)}
        >
          {row.original.reference_number ?? "Untitled batch"}
        </Button>
      ),
      size: 160,
      minSize: 130,
      enableHiding: false,
    },
    ...(showCompany
      ? [
          companyColumn<ArBatchRow>((batch) => batch.company, {
            enableSorting: false,
          }),
        ]
      : []),
    {
      id: "total_amount",
      header: "Total amount",
      accessorKey: "total_amount",
      cell: ({ row }) => (
        <span className="text-sm tabular-nums">{formatArMoney(row.original.total_amount)}</span>
      ),
      size: 140,
      minSize: 110,
    },
    {
      id: "status",
      header: "Post status",
      accessorKey: "status",
      cell: ({ row }) => <ArBatchStatusBadge status={row.original.status as ArBatchStatus} />,
      size: 140,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "created_by",
      header: "Created by",
      accessorKey: "created_by",
      cell: ({ row }) => (
        <span className="block truncate text-sm">{row.original.created_by ?? "—"}</span>
      ),
      size: 160,
      minSize: 130,
      enableSorting: false,
    },
    {
      id: "created_at",
      header: "Created date",
      accessorKey: "created_at",
      cell: ({ row }) => <span className="text-sm">{formatArDate(row.original.created_at)}</span>,
      size: 140,
      minSize: 120,
    },
    {
      id: "load_count",
      header: "Invoices",
      accessorKey: "load_count",
      cell: ({ row }) => <span className="text-sm tabular-nums">{row.original.load_count}</span>,
      size: 100,
      minSize: 80,
    },
    {
      id: "company_factor",
      header: "Remit payment",
      // `company_factor.name` rides on the list row now, so the name no longer has
      // to be resolved against a separately-fetched factors list.
      cell: ({ row }) => (
        <span className="block truncate text-sm">{row.original.company_factor_name ?? "—"}</span>
      ),
      size: 200,
      minSize: 150,
      enableSorting: false,
    },
    {
      // Text and its affordance in one cell, always visible. One button, and it
      // reflects the row: comment icon to write the first note, pencil to edit
      // the one shown. Previously this was two columns — the note, then a
      // headerless button that always *added* — so you read one note and wrote
      // another. No em-dash placeholder: on a batch with no note the icon is
      // the content.
      id: "latest_note",
      header: "Notes",
      accessorKey: "latest_note",
      cell: ({ row }) => {
        const note = row.original.latest_note;
        const content = note?.content?.trim();

        return (
          <div className="flex w-full min-w-0 items-center gap-1.5">
            <span className="min-w-0 flex-1 truncate text-sm" title={content || undefined}>
              {content}
            </span>
            <ArBatchNoteButton
              batchUuid={row.original.uuid}
              note={note}
              className={cn(cellActionButtonBase, "size-6 rounded-sm")}
            />
          </div>
        );
      },
      size: 240,
      minSize: 160,
      enableSorting: false,
    },
  ];
}
