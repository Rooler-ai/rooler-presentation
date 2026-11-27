"use client";

import type { CompanyDocumentRequestRead } from "@/shared/api/generated/models";
import { HoverPrefetchLink, OutlineStatusBadge } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import type { SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";

import {
  candidateHref,
  documentRequestStatusMeta,
  formatChannels,
  formatRequestDate,
} from "../lib/document-requests";

/** column.id → querykit sort path (gated on `query-config.sortable`). */
export const DOCUMENT_REQUEST_SORT_FIELDS: SortFieldMap = {
  doc_label: "doc_kind",
  status: "status",
  created_at: "created_at",
  received_at: "received_at",
  last_notified_at: "last_notified_at",
};

const Empty = () => <span className="text-label-tertiary">—</span>;

const text = (value: string | null) =>
  value ? <span className="truncate">{value}</span> : <Empty />;

export function getDocumentRequestColumns(): ColumnDef<CompanyDocumentRequestRead>[] {
  return [
    {
      id: "person",
      accessorFn: (row) => row.person_name ?? "",
      header: "Person",
      cell: ({ row }) => (
        <HoverPrefetchLink
          href={candidateHref(row.original.hiring_case_uuid)}
          className="truncate font-medium text-label hover:underline"
        >
          {row.original.person_name || "Unnamed candidate"}
        </HoverPrefetchLink>
      ),
      size: 220,
      minSize: 160,
      enableSorting: false,
    },
    {
      id: "doc_label",
      accessorKey: "doc_label",
      header: "Document",
      cell: ({ row }) => text(row.original.doc_label),
      size: 200,
      minSize: 140,
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const meta = documentRequestStatusMeta(row.original.status);
        return <OutlineStatusBadge label={meta.label} className={meta.className} />;
      },
      size: 130,
      minSize: 110,
    },
    {
      id: "created_at",
      accessorKey: "created_at",
      header: "Requested on",
      cell: ({ row }) => text(formatRequestDate(row.original.created_at)),
      size: 140,
      minSize: 120,
    },
    {
      id: "channels",
      accessorFn: (row) => formatChannels(row.channels) ?? "",
      header: "Sent via",
      cell: ({ row }) => text(formatChannels(row.original.channels)),
      size: 150,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "received_at",
      accessorKey: "received_at",
      header: "Received on",
      cell: ({ row }) => text(formatRequestDate(row.original.received_at)),
      size: 140,
      minSize: 120,
    },
    {
      // The row carries no reminder count — only when the person was last notified
      // (the request itself, a manual remind or the daily 15:00 UTC job).
      id: "last_notified_at",
      accessorKey: "last_notified_at",
      header: "Last reminder",
      cell: ({ row }) => text(formatRequestDate(row.original.last_notified_at)),
      size: 140,
      minSize: 120,
    },
  ];
}
