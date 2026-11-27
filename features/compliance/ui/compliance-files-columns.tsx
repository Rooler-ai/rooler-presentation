import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { formatBytes } from "@/shared/hooks/use-file-upload";
import { Button } from "@/shared/ui/components/button";
import { IconTrash01 } from "@/shared/ui/icons";

import type { ComplianceFile } from "../model";
import {
  ComplianceDateCell,
  ComplianceNotesCell,
  ComplianceStatusCell,
  type SaveComplianceFile,
} from "./compliance-file-cells";

/** Removes one uploaded file. Omit to render the grid without the trailing rail. */
export type DeleteComplianceFile = (file: ComplianceFile) => void;

/**
 * Columns of the folder-files grid (Figma 1315:97085): name, size, then the
 * compliance record — status, issue, expiry, notes — each saving on its own.
 * Content type is deliberately absent: the filename's extension already says it.
 */
export function createComplianceFilesColumns(
  onSave: SaveComplianceFile,
  onDelete?: DeleteComplianceFile,
): ColumnDef<ComplianceFile>[] {
  return [
    {
      id: "original_filename",
      accessorKey: "original_filename",
      header: "File Name",
      cell: ({ row }) => (
        <span className="text-sm font-medium whitespace-nowrap">
          {row.original.original_filename}
        </span>
      ),
      size: 240,
      minSize: 160,
    },
    {
      id: "file_size",
      accessorKey: "file_size",
      header: "File Size",
      cell: ({ row }) => (
        <span className="text-sm whitespace-nowrap">{formatBytes(row.original.file_size)}</span>
      ),
      size: 110,
      minSize: 90,
    },
    {
      id: "status",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => <ComplianceStatusCell file={row.original} onSave={onSave} />,
      size: 160,
      minSize: 140,
    },
    {
      id: "issue_date",
      header: "Issue Date",
      enableSorting: false,
      cell: ({ row }) => (
        <ComplianceDateCell field="issue_date" file={row.original} onSave={onSave} />
      ),
      size: 170,
      minSize: 160,
    },
    {
      id: "expiry_date",
      header: "Expiry Date",
      enableSorting: false,
      cell: ({ row }) => (
        <ComplianceDateCell field="expiry_date" file={row.original} onSave={onSave} />
      ),
      size: 170,
      minSize: 160,
    },
    {
      id: "notes",
      header: "Notes",
      enableSorting: false,
      cell: ({ row }) => <ComplianceNotesCell file={row.original} onSave={onSave} />,
      size: 220,
      minSize: 180,
    },
    ...(onDelete
      ? [
          {
            id: "actions",
            header: "",
            enableSorting: false,
            enableHiding: false,
            cell: ({ row }) => (
              <div className="flex w-full items-center justify-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-[30px] shrink-0 cursor-pointer rounded-full border border-line bg-surface-secondary text-label-secondary hover:bg-surface-tertiary hover:text-label"
                  onClick={(event) => {
                    event.stopPropagation();
                    onDelete(row.original);
                  }}
                  aria-label={`Delete ${row.original.original_filename}`}
                  title="Delete file"
                >
                  <IconTrash01 className="size-4" aria-hidden />
                </Button>
              </div>
            ),
            // Just the 30px button plus the cell's own padding — the rail is an
            // affordance, not a column of data.
            size: 56,
            minSize: 56,
            // Pinned to the right edge so the rail stays reachable however far
            // the compliance columns push the grid sideways.
            meta: {
              pinRight: true,
              disableColumnReorder: true,
              disableUserPinLeft: true,
            },
          } satisfies ColumnDef<ComplianceFile>,
        ]
      : []),
  ];
}
