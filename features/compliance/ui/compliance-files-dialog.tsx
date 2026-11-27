"use client";

import { useMemo } from "react";

import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { IconPlus } from "@/shared/ui/icons";

import { useComplianceFolderFilesQuery, usePatchComplianceFileMutation } from "../hooks";
import type { ComplianceFile } from "../model";
import { createComplianceFilesColumns } from "./compliance-files-columns";

export interface ComplianceFilesDialogProps {
  folderUuid: string | null;
  ownerUuid: string | null;
  folderName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Shows the footer's "Add file" CTA — callers that can upload wire it here. */
  onAddFile?: () => void;
  /**
   * Shows the row's delete button. The caller owns the mutation (and any
   * confirmation) — deleting a file is a file-management concern, not a
   * compliance one.
   */
  onDeleteFile?: (file: ComplianceFile) => void;
}

/**
 * The files inside one document category, with their compliance metadata
 * editable in place (Figma 1315:97085): a 54px title bar carrying the folder's
 * name and a red Close, the grid, then Cancel / Add file on a ruled footer.
 */
export function ComplianceFilesDialog({
  folderUuid,
  ownerUuid,
  folderName,
  open,
  onOpenChange,
  onAddFile,
  onDeleteFile,
}: ComplianceFilesDialogProps) {
  // Fetch only while the dialog is open with a selected folder + owner.
  const { files, isLoading } = useComplianceFolderFilesQuery(
    open ? folderUuid : null,
    open ? ownerUuid : null,
  );

  const { mutate } = usePatchComplianceFileMutation();

  const columns = useMemo(
    () =>
      createComplianceFilesColumns(
        (fileUuid, payload) => mutate({ fileUuid, payload }),
        onDeleteFile,
      ),
    [mutate, onDeleteFile],
  );

  const isEmpty = !isLoading && files.length === 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="gap-0 rounded-3xl p-0 sm:max-w-[880px]"
      >
        <div className="flex h-[54px] items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label">
            {folderName ?? "Files"}
          </DialogTitle>
          <DialogClose className="text-base leading-5 font-medium text-status-red outline-none">
            Close
          </DialogClose>
        </div>

        <div className="flex max-h-[60vh] min-h-[180px] min-w-0 flex-col overflow-hidden border-b border-line p-4">
          {isEmpty ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-line text-sm font-medium text-label-secondary">
              No files in this folder yet
            </div>
          ) : (
            <DataGridTable
              tableId="compliance-files-table"
              columns={columns}
              data={files}
              getRowId={(row) => row.uuid}
              isLoading={isLoading}
              virtualized={false}
              autoHeight
              compactLayout
              hideViewOptions
            />
          )}
        </div>

        <div className="flex justify-end gap-2 p-4">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="h-9 w-25 rounded-xl border border-line bg-surface text-sm font-medium text-label hover:bg-surface-secondary"
          >
            Cancel
          </button>
          {onAddFile ? (
            <button
              type="button"
              onClick={onAddFile}
              className="flex h-9 w-25 items-center justify-center gap-1.5 rounded-xl bg-primary text-sm font-medium text-white hover:bg-primary/90"
            >
              <IconPlus className="size-4" />
              Add file
            </button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
