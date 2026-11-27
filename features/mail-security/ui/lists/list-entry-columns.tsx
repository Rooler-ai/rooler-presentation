"use client";

import {
  mailSecurityListLabel,
  mailSecurityMatchLabel,
  mailSecuritySourceLabel,
} from "@/entities/mail-security";
import type { MailSecurityListEntryRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { Button } from "@/shared/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { IconTrash01 } from "@/shared/ui/icons";

export interface ListEntryDeleteOptions {
  isDeleting: boolean;
  onDelete: (entry: MailSecurityListEntryRead) => void;
  /**
   * Why this row can't be removed here (e.g. a `partner_seed` org entry), or
   * `null` when it can — a non-null hint disables the button and shows as its
   * tooltip.
   */
  deleteDisabledHint?: (entry: MailSecurityListEntryRead) => string | null;
}

export interface ListEntryColumnOptions {
  /** Pass only with the edit permission — without it there is no delete column. */
  delete?: ListEntryDeleteOptions;
}

const muted = (value: string) => (
  <span className="block truncate text-label-secondary">{value}</span>
);

function DeleteEntryButton({
  entry,
  isDeleting,
  onDelete,
  disabledHint,
}: {
  entry: MailSecurityListEntryRead;
  isDeleting: boolean;
  onDelete: (entry: MailSecurityListEntryRead) => void;
  disabledHint: string | null;
}) {
  const locked = disabledHint !== null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* A disabled button gets no hover — the span carries the hint. */}
        <span tabIndex={locked ? 0 : -1} className="inline-flex">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7 text-label-secondary hover:text-accent-red"
            disabled={locked || isDeleting}
            aria-label={disabledHint ?? `Remove ${entry.value}`}
            onClick={(event) => {
              event.stopPropagation();
              onDelete(entry);
            }}
          >
            <IconTrash01 className="size-4" />
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{disabledHint ?? "Remove"}</TooltipContent>
    </Tooltip>
  );
}

/**
 * An approve / block list's columns — list, match, value, source, note,
 * expires, added — plus a delete column when `delete` is passed. Shared by a
 * mailbox's personal lists and the organization's lists.
 */
export function getListEntryColumns({
  delete: deleteOptions,
}: ListEntryColumnOptions = {}): ColumnDef<MailSecurityListEntryRead>[] {
  const columns: ColumnDef<MailSecurityListEntryRead>[] = [
    {
      id: "list",
      accessorKey: "list",
      header: "List",
      cell: ({ row }) => (
        <span
          className={
            row.original.list === "block"
              ? "font-medium text-accent-red"
              : "font-medium text-accent-green"
          }
        >
          {mailSecurityListLabel(row.original.list)}
        </span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "match",
      accessorKey: "match",
      header: "Match",
      cell: ({ row }) => muted(mailSecurityMatchLabel(row.original.match)),
      size: 110,
      minSize: 90,
    },
    {
      id: "value",
      accessorKey: "value",
      header: "Sender or domain",
      cell: ({ row }) => (
        <span className="block truncate font-medium text-label">{row.original.value}</span>
      ),
      size: 260,
      minSize: 160,
      enableHiding: false,
    },
    {
      id: "source",
      accessorKey: "source",
      header: "Source",
      cell: ({ row }) => muted(mailSecuritySourceLabel(row.original.source)),
      size: 200,
      minSize: 140,
    },
    {
      id: "note",
      accessorKey: "note",
      header: "Note",
      cell: ({ row }) => muted(row.original.note?.trim() || "—"),
      size: 220,
      minSize: 140,
    },
    {
      id: "expires_at",
      accessorKey: "expires_at",
      header: "Expires",
      cell: ({ row }) =>
        muted(row.original.expires_at ? formatDate(row.original.expires_at) : "Never"),
      size: 140,
      minSize: 110,
    },
    {
      id: "created_at",
      accessorKey: "created_at",
      header: "Added",
      cell: ({ row }) => muted(formatDate(row.original.created_at)),
      size: 140,
      minSize: 110,
    },
  ];
  // The list is read newest first from the server (`created_at:desc`); a header
  // click would only re-sort the loaded page, so headers do not sort.
  const unsorted = columns.map((column) => ({ ...column, enableSorting: false }));
  if (!deleteOptions) return unsorted;
  const { isDeleting, onDelete, deleteDisabledHint } = deleteOptions;
  return [
    ...unsorted,
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <DeleteEntryButton
            entry={row.original}
            isDeleting={isDeleting}
            onDelete={onDelete}
            disabledHint={deleteDisabledHint?.(row.original) ?? null}
          />
        </div>
      ),
      size: 56,
      minSize: 56,
      enableSorting: false,
      enableHiding: false,
    },
  ];
}
