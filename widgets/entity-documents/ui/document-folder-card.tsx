"use client";

import { useState, type ReactNode } from "react";

import type { FolderRead as Folder } from "@/shared/api/generated/models";
import {
  ComplianceDateCell,
  ComplianceNotesCell,
  ComplianceStatusCell,
  type ComplianceFile,
  type SaveComplianceFile,
  useComplianceFolderFilesQuery,
  usePatchComplianceFileMutation,
} from "@/features/compliance";
import { formatBytes } from "@/shared/hooks/use-file-upload";
import { cn } from "@/shared/lib/cn";
import { formatDate, capitalize } from "@/shared/lib/format";
import { DocumentFolderIcon } from "@/shared/ui";
import { IconDotsGrid, IconDownload01, IconEye, IconTrash01 } from "@/shared/ui/icons";

/** Columns of the per-folder file table (Figma 1578:116322). */
const COLUMNS = [
  "File size",
  "Issue date",
  "Expiry date",
  "Uploaded date",
  "Status",
  "Notes",
] as const;

/** `employment_verification` → `Employment Verification`. */
export const formatFolderDisplayName = (name: string) =>
  name
    .split("_")
    .map((word) => capitalize(word))
    .join(" ");

function RowActionButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-secondary text-label transition-colors hover:bg-surface-tertiary"
    >
      {children}
    </button>
  );
}

export interface DocumentFolderCardProps {
  folder: Folder;
  /** Owner (driver / truck) uuid — scopes the compliance file list to it. */
  ownerUuid: string;
  /** Downloads every file in the folder (no bulk endpoint yet — one by one). */
  onDownloadFolder: (folder: Folder) => void;
  onViewFile: (file: ComplianceFile) => void;
  onDownloadFile: (file: ComplianceFile) => void;
  /** Omitted when the viewer lacks the file:delete permission. */
  onDeleteFile?: (file: ComplianceFile) => void;
  /** An owner-specific control at the header's right end, before the folder download. */
  headerAction?: ReactNode;
  /** An owner-specific strip between the header and the files (e.g. an open request for this document). */
  beneathHeader?: ReactNode;
}

/**
 * One document category of an entity's Documents tab (Figma 1578:116446): a
 * 56px card with a filled folder glyph (green with a count when it holds files,
 * grey when empty) and the folder name. A folder with files expands to a table
 * of those files — their compliance metadata (issue/expiry date, status, notes)
 * is fetched from the compliance API and editable in place — and each row
 * carries view / delete / download actions; the card itself downloads all.
 */
export function DocumentFolderCard({
  folder,
  ownerUuid,
  onDownloadFolder,
  onViewFile,
  onDownloadFile,
  onDeleteFile,
  headerAction,
  beneathHeader,
}: DocumentFolderCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const fileCount = folder.files?.length ?? 0;
  const hasFiles = fileCount > 0;
  const displayName = formatFolderDisplayName(folder.name);

  // Compliance files carry the richer metadata (issue/expiry/status/notes) that
  // the file-management list lacks. Fetched lazily — only once the card opens.
  const { files, isLoading } = useComplianceFolderFilesQuery(
    isOpen ? folder.uuid : null,
    isOpen ? ownerUuid : null,
  );

  // Each editable cell saves its own field; the mutation refreshes compliance
  // data on success (permission gating lives inside the cells).
  const { mutate: patchFile } = usePatchComplianceFileMutation();
  const handleSaveCompliance: SaveComplianceFile = (fileUuid, payload) =>
    patchFile({ fileUuid, payload });

  const cellClass = "whitespace-nowrap border border-line px-4 py-2.5 font-medium text-label";
  const colCount = COLUMNS.length + 1;

  return (
    <div className="overflow-hidden rounded-2xl border border-line">
      <div className="flex h-14 items-center justify-between bg-surface-card pl-3 pr-4">
        <button
          type="button"
          onClick={() => hasFiles && setIsOpen((prev) => !prev)}
          aria-expanded={hasFiles ? isOpen : undefined}
          disabled={!hasFiles}
          className={cn(
            "flex h-full min-w-0 flex-1 items-center gap-3 text-left",
            hasFiles ? "cursor-pointer" : "cursor-default",
          )}
        >
          <DocumentFolderIcon hasFiles={hasFiles} className="h-6 w-[29px] shrink-0" />
          <span className="min-w-0 truncate text-base font-medium text-label">
            {displayName}
            {hasFiles ? ` (${fileCount})` : ""}
          </span>
        </button>
        {/* The download slot is always 32px wide, so an owner's action lines up across
            folders whether or not this one has files to download. */}
        <div className="ml-2 flex shrink-0 items-center gap-3">
          {headerAction}
          {hasFiles ? (
            <button
              type="button"
              onClick={() => onDownloadFolder(folder)}
              aria-label={`Download ${displayName}`}
              className="flex size-8 shrink-0 items-center justify-center rounded-lg text-label hover:bg-surface-secondary hover:text-label-secondary"
            >
              <IconDownload01 className="size-5" />
            </button>
          ) : (
            <span className="size-8 shrink-0" aria-hidden="true" />
          )}
        </div>
      </div>

      {beneathHeader ? (
        <div className="border-t border-line bg-surface">{beneathHeader}</div>
      ) : null}
      {isOpen && hasFiles ? (
        <div className="bg-surface p-3">
          <div className="overflow-x-auto rounded-[10px] border border-line">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  {COLUMNS.map((column) => (
                    <th
                      key={column}
                      colSpan={column === "Notes" ? 2 : 1}
                      className="border border-line bg-surface-secondary px-3 py-3 text-left align-middle"
                    >
                      <span className="flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-label-tertiary">
                        <IconDotsGrid className="size-3.5 shrink-0" />
                        {column}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td
                      colSpan={colCount}
                      className="border border-line px-4 py-6 text-center text-sm font-medium text-label-secondary"
                    >
                      Loading files…
                    </td>
                  </tr>
                ) : files.length === 0 ? (
                  <tr>
                    <td
                      colSpan={colCount}
                      className="border border-line px-4 py-6 text-center text-sm font-medium text-label-secondary"
                    >
                      No files in this folder yet.
                    </td>
                  </tr>
                ) : (
                  files.map((file) => (
                    <tr key={file.uuid}>
                      <td className={cellClass}>{formatBytes(file.file_size)}</td>
                      <td className="border border-line px-3 py-2">
                        <ComplianceDateCell
                          field="issue_date"
                          file={file}
                          onSave={handleSaveCompliance}
                        />
                      </td>
                      <td className="border border-line px-3 py-2">
                        <ComplianceDateCell
                          field="expiry_date"
                          file={file}
                          onSave={handleSaveCompliance}
                        />
                      </td>
                      <td className={cellClass}>{formatDate(file.created_at)}</td>
                      <td className="border border-line px-3 py-2">
                        <ComplianceStatusCell file={file} onSave={handleSaveCompliance} />
                      </td>
                      <td className="w-full border border-line px-3 py-2">
                        <ComplianceNotesCell file={file} onSave={handleSaveCompliance} />
                      </td>
                      <td className="border border-line px-4 py-2.5">
                        <div className="flex items-center justify-end gap-2">
                          <RowActionButton
                            label={`View ${file.original_filename}`}
                            onClick={() => onViewFile(file)}
                          >
                            <IconEye className="size-4" />
                          </RowActionButton>
                          {onDeleteFile ? (
                            <RowActionButton
                              label={`Delete ${file.original_filename}`}
                              onClick={() => onDeleteFile(file)}
                            >
                              <IconTrash01 className="size-4" />
                            </RowActionButton>
                          ) : null}
                          <RowActionButton
                            label={`Download ${file.original_filename}`}
                            onClick={() => onDownloadFile(file)}
                          >
                            <IconDownload01 className="size-4" />
                          </RowActionButton>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
