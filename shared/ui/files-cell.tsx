"use client";

import { isNotFoundError } from "@/shared/lib/errors";

import { Folder } from "lucide-react";

import type { FileRead, FolderRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { DOWNLOAD_NOT_IN_SELECTION_MESSAGE, downloadStoredFile } from "@/shared/lib/download-file";
import { showApiErrorToast, showErrorToast } from "@/shared/ui/toast-helpers";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";

export interface FolderFileEntry {
  uuid: string;
  name: string;
  /** Storage path — what the download opens. */
  path: string;
}

/** A folder that actually holds files, with nested files flattened for download. */
export interface FolderFileSummary {
  uuid: string;
  name: string;
  files: FolderFileEntry[];
}

const flattenFiles = (folder: FolderRead): FileRead[] => [
  ...(folder.files ?? []),
  ...(folder.folders ?? []).flatMap(flattenFiles),
];

/**
 * Flatten an owner's folder tree to the folders that actually hold files.
 *
 * Sub-folder files roll up into their top-level folder so the cell shows one
 * chip per folder rather than a tree; empty folders are dropped so a load with
 * no documents renders a dash instead of a row of zeroes.
 */
export const summarizeFolders = (folders: FolderRead[] | undefined): FolderFileSummary[] =>
  (folders ?? [])
    .map((folder) => ({
      uuid: folder.uuid,
      name: folder.name,
      files: flattenFiles(folder).map((file) => ({
        uuid: file.uuid,
        name: file.original_filename,
        path: file.path,
      })),
    }))
    .filter((folder) => folder.files.length > 0);

/**
 * Icon colour per folder, so POD / BOL / Rate confirmation are distinguishable
 * at a glance. Keyed by name and stable across rows — the same folder is always
 * the same colour — with a hash fallback for company-created folders.
 */
const FOLDER_ACCENTS = [
  "text-emerald-600",
  "text-sky-600",
  "text-amber-600",
  "text-violet-600",
  "text-rose-600",
  "text-teal-600",
] as const;

export const folderAccentClass = (name: string): string => {
  const key = name.trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return FOLDER_ACCENTS[hash % FOLDER_ACCENTS.length]!;
};

/**
 * Save a file from the cell's dropdown.
 *
 * Not `file.path` — that is the storage key, and opening it lands on a 404 (or
 * an XML access-denied). The link comes from the file-manager's `/download-url`,
 * whose signature saves under the original filename. The link request carries
 * the page's company selection, so a file of an unselected company is a 404.
 */
export const downloadFolderFile = (file: FolderFileEntry): void => {
  void downloadStoredFile(file.uuid).catch((error: unknown) => {
    if (isNotFoundError(error)) showErrorToast(DOWNLOAD_NOT_IN_SELECTION_MESSAGE);
    else showApiErrorToast(error, "Failed to download the file. Please try again.");
  });
};

export interface FilesCellProps {
  /** Raw folder tree off the row; summarized here so callers pass it straight through. */
  folders: FolderRead[] | undefined;
  /** Defaults to {@link downloadFolderFile}. */
  onDownloadFile?: (file: FolderFileEntry) => void;
}

/**
 * One chip per folder holding a file: coloured folder icon + folder name + file
 * count, with the filenames on hover. Clicking opens the folder's files; picking
 * one downloads it through its storage path — the same mechanism the shared
 * files panels use.
 */
export function FilesCell({ folders, onDownloadFile = downloadFolderFile }: FilesCellProps) {
  const summaries = summarizeFolders(folders);
  if (!summaries.length) return <span className="text-muted-foreground">—</span>;

  return (
    <div className="flex min-w-0 items-center gap-1.5">
      {summaries.map((folder) => (
        <DropdownMenu key={folder.uuid}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              onClick={(e) => e.stopPropagation()}
              title={folder.files.map((f) => f.name).join("\n")}
              aria-label={`${folder.name} — ${folder.files.length} file${folder.files.length > 1 ? "s" : ""}`}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-line bg-surface px-1.5 py-0.5 text-xs font-medium text-label-secondary hover:bg-accent/50"
            >
              <Folder className={cn("size-3.5 shrink-0", folderAccentClass(folder.name))} />
              <span className="max-w-[7rem] truncate">{folder.name}</span>
              <span className="tabular-nums text-label-tertiary">{folder.files.length}</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuLabel className="truncate">{folder.name}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {folder.files.map((file) => (
              <DropdownMenuItem
                key={file.uuid}
                title={file.name}
                onSelect={() => onDownloadFile(file)}
              >
                <span className="truncate">{file.name}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ))}
    </div>
  );
}
