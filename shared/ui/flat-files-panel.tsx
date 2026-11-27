"use client";

import type { FileRead as File, FolderRead as Folder } from "@/shared/api/generated/models";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconDownload01, IconFile06, IconTrash01 } from "@/shared/ui/icons";

/** Root/default folder new uploads land in (flat view hides the folder tree). */
const uploadTargetFolder = (folders: Folder[]): Folder | undefined =>
  folders.find((f) => f.is_root) ?? folders[0];

export interface FlatFilesPanelProps {
  folders: Folder[];
  isLoading?: boolean;
  errorMessage?: string | null;
  /**
   * Open the upload dialog for the resolved default folder. Called with `""`
   * when the owner has no folder yet — the host resolves one (see
   * `FilesSection`), so the button never disappears just because the backend
   * hasn't provisioned this owner type.
   */
  onUploadToFolder: (folderUuid: string) => void;
  onDeleteFile?: (fileUuid: string) => void | Promise<void>;
  onDownloadFile?: (file: File) => void;
  /** Hide upload affordances (e.g. viewer lacks the file:create permission). */
  canUpload?: boolean;
}

/**
 * Flat file list for detail-page sidebars (Figma 888:34846): every file across
 * the record's folders shown as one list — filename + delete/download — with a
 * pinned "Upload files" bar. Presentation-only; data/mutations live in feature
 * hooks (`useFilesQuery`, `useUploadFilesMutation`, …).
 */
export const FlatFilesPanel = ({
  folders,
  isLoading = false,
  errorMessage = null,
  onUploadToFolder,
  onDeleteFile,
  onDownloadFile,
  canUpload = true,
}: FlatFilesPanelProps) => {
  const files = folders.flatMap((folder) => folder.files ?? []);
  const targetFolder = uploadTargetFolder(folders);
  const triggerUpload = () => onUploadToFolder(targetFolder?.uuid ?? "");

  const uploadButton = canUpload ? (
    <Button type="button" onClick={triggerUpload} className="h-9 rounded-[12px] px-6 shadow-none">
      <IconFile06 className="mr-1.5 h-4 w-4" /> Upload files
    </Button>
  ) : null;

  return (
    <div className="flex min-h-[360px] flex-1 flex-col overflow-hidden rounded-[12px] border border-line bg-surface-secondary">
      {isLoading ? (
        <div className="flex flex-1 flex-col gap-2 p-3">
          <Skeleton className="h-6 w-full rounded-lg" />
          <Skeleton className="h-6 w-full rounded-lg" />
          <Skeleton className="h-6 w-full rounded-lg" />
        </div>
      ) : errorMessage ? (
        <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-label-secondary">
          {errorMessage}
        </div>
      ) : files.length === 0 ? (
        // Empty state (Figma 888:34650).
        <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
          <div className="flex flex-col items-center gap-1">
            <p className="text-lg font-semibold text-label">No files yet</p>
            <p className="w-[236px] text-center text-sm text-label-secondary">
              Upload files to keep all documents organized in one place.
            </p>
          </div>
          {uploadButton}
        </div>
      ) : (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            <ul className="divide-y divide-dashed divide-line rounded-[10px] border border-line bg-surface p-3">
              {files.map((file) => (
                <li
                  key={file.uuid}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <span className="min-w-0 truncate text-xs font-medium text-label-secondary">
                    {file.original_filename}
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    {onDeleteFile ? (
                      <button
                        type="button"
                        aria-label={`Delete ${file.original_filename}`}
                        onClick={() => void onDeleteFile(file.uuid)}
                        className="cursor-pointer text-destructive hover:opacity-70"
                      >
                        <IconTrash01 className="h-4 w-4" />
                      </button>
                    ) : null}
                    {/* file.path is a raw S3 key, not a link — downloading requires the
                        presigned URL, so without a handler there is no button. */}
                    {onDownloadFile ? (
                      <button
                        type="button"
                        aria-label={`Download ${file.original_filename}`}
                        onClick={() => onDownloadFile(file)}
                        className="cursor-pointer text-label hover:opacity-70"
                      >
                        <IconDownload01 className="h-4 w-4" />
                      </button>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          {uploadButton ? (
            <div className="flex shrink-0 justify-end border-t border-line p-3">{uploadButton}</div>
          ) : null}
        </>
      )}
    </div>
  );
};
