"use client";

import { useCallback, useState } from "react";
import { ChevronDown, Folder as EmptyFolderIcon, FolderOpen, ListTreeIcon } from "lucide-react";
import { RiDeleteBinLine, RiDownloadLine, RiUploadLine } from "@remixicon/react";

import { Skeleton } from "@/shared/ui/components/skeleton";
import { Button } from "@/shared/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { FolderListExpandCollapseToolbar } from "./folder-list-expand-collapse-toolbar";
import { cn } from "@/shared/lib/cn";
import type { FileRead as File, FolderRead as Folder } from "@/shared/api/generated/models";
import { capitalize } from "@/shared/lib/format";

const formatFolderDisplayName = (name: string) =>
  name
    .split("_")
    .map((word) => capitalize(word))
    .join(" ");

export interface FolderManagerFilesPanelProps {
  folders: Folder[];
  isLoading?: boolean;
  errorMessage?: string | null;
  onUploadToFolder: (folderUuid: string) => void;
  onDeleteFile?: (fileUuid: string) => void | Promise<void>;
  onDownloadFile?: (file: File) => void;
  /** Hide upload affordances (e.g. viewer lacks the file:create permission). */
  canUpload?: boolean;
  emptyFoldersMessage?: string;
  innerTitle?: string;
}

/**
 * Collapsible folder/file list for core file-manager owners (drivers, trucks, trailers, …).
 * Presentation-only; data fetching lives in feature hooks (`useFilesQuery`, etc.).
 */
export const FolderManagerFilesPanel = ({
  folders,
  isLoading = false,
  errorMessage = null,
  onUploadToFolder,
  onDeleteFile,
  onDownloadFile,
  canUpload = true,
  emptyFoldersMessage = "No folders for this record yet.",
  innerTitle = "Attachments",
}: FolderManagerFilesPanelProps) => {
  const [openByFolderId, setOpenByFolderId] = useState<Record<string, boolean>>({});

  const handleOpenChange = useCallback((folderUuid: string, open: boolean) => {
    setOpenByFolderId((prev) => ({ ...prev, [folderUuid]: open }));
  }, []);

  const handleExpandAll = useCallback(() => {
    setOpenByFolderId(Object.fromEntries(folders.map((f) => [f.uuid, true])));
  }, [folders]);

  const handleCollapseAll = useCallback(() => {
    setOpenByFolderId({});
  }, []);

  return (
    <div className="max-h-[500px] overflow-y-auto pr-2">
      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : errorMessage ? (
        <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
          {errorMessage}
        </div>
      ) : folders.length === 0 ? (
        <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
          {emptyFoldersMessage}
        </div>
      ) : (
        <div className="rounded-md border border-border bg-muted/20">
          <div className="space-y-2 border-b px-3 py-2">
            <div className="flex items-center gap-2">
              <ListTreeIcon className="h-4 w-4 text-muted-foreground" aria-hidden />
              <span className="text-sm font-medium">{innerTitle}</span>
            </div>
            <FolderListExpandCollapseToolbar
              onExpandAll={handleExpandAll}
              onCollapseAll={handleCollapseAll}
            />
          </div>
          <div className="flex flex-col gap-0.5 p-2">
            {folders.map((folder) => {
              const files = folder.files ?? [];
              const isOpen = Boolean(openByFolderId[folder.uuid]);
              return (
                <Collapsible
                  key={folder.uuid}
                  open={isOpen}
                  onOpenChange={(open) => handleOpenChange(folder.uuid, open)}
                  className="rounded-sm border border-transparent hover:bg-accent/50"
                >
                  <div className="flex items-center gap-1">
                    <CollapsibleTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-9 flex-1 justify-start gap-2 px-2 font-normal"
                        aria-expanded={isOpen}
                      >
                        <ChevronDown
                          className={cn(
                            "size-4 shrink-0 text-muted-foreground transition-transform",
                            !isOpen && "-rotate-90",
                          )}
                          aria-hidden
                        />
                        {isOpen ? (
                          <FolderOpen
                            className="size-4 shrink-0 text-muted-foreground"
                            aria-hidden
                          />
                        ) : (
                          <EmptyFolderIcon
                            className="size-4 shrink-0 text-muted-foreground"
                            strokeWidth={1.75}
                            aria-hidden
                          />
                        )}
                        <span className="min-w-0 truncate text-sm">
                          {formatFolderDisplayName(folder.name)} ({files.length})
                        </span>
                      </Button>
                    </CollapsibleTrigger>
                    {canUpload ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0"
                        onClick={() => onUploadToFolder(folder.uuid)}
                        aria-label={`Upload to ${folder.name}`}
                      >
                        <RiUploadLine className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </div>
                  <CollapsibleContent>
                    <div className="border-t border-border/60 py-1 pe-2">
                      {files.length === 0 ? (
                        <div className="flex flex-col items-center justify-center gap-3 px-4 py-8 text-center">
                          <div
                            className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted"
                            aria-hidden
                          >
                            <EmptyFolderIcon
                              className="size-6 text-foreground"
                              strokeWidth={1.75}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <p className="text-sm font-semibold text-foreground">No Files Yet</p>
                            <p className="mx-auto max-w-[280px] text-xs leading-relaxed text-muted-foreground">
                              No files in this folder yet. Get started by uploading files.
                            </p>
                          </div>
                          {canUpload ? (
                            <Button
                              type="button"
                              variant="default"
                              size="sm"
                              className="mt-0.5 h-9 px-5 font-semibold shadow-sm"
                              onClick={() => onUploadToFolder(folder.uuid)}
                            >
                              Upload Files
                            </Button>
                          ) : null}
                        </div>
                      ) : (
                        <ul className="space-y-1 ps-8">
                          {files.map((file) => (
                            <li
                              key={file.uuid}
                              className="flex items-center justify-between gap-2 rounded-sm py-1 text-sm"
                            >
                              <span className="min-w-0 truncate">{file.original_filename}</span>
                              <div className="flex shrink-0 items-center gap-0.5">
                                {/* file.path is a raw S3 key, not a link — downloading requires
                                    the presigned URL, so without a handler there is no button. */}
                                {onDownloadFile ? (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7"
                                    aria-label={`Download ${file.original_filename}`}
                                    onClick={() => onDownloadFile(file)}
                                  >
                                    <RiDownloadLine className="h-4 w-4" />
                                  </Button>
                                ) : null}
                                {onDeleteFile ? (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-destructive"
                                    aria-label={`Delete ${file.original_filename}`}
                                    onClick={() => void onDeleteFile(file.uuid)}
                                  >
                                    <RiDeleteBinLine className="h-4 w-4" />
                                  </Button>
                                ) : null}
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
