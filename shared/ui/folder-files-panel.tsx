"use client";

import { useCallback, useState, type ComponentType, type SVGProps } from "react";

import type { FileRead as File, FolderRead as Folder } from "@/shared/api/generated/models";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  IconBank,
  IconClipboard,
  IconClipboardCheck,
  IconContainer,
  IconCreditCard02,
  IconDownload01,
  IconFile06,
  IconFileSearch01,
  IconFolder,
  IconFuel,
  IconImage01,
  IconMail02,
  IconReceiptCheck,
  IconShield02,
  IconShieldTick,
  IconTrash01,
  IconTruck01,
  IconUser02,
  IconVideoRecorder,
} from "@/shared/ui/icons";
import { capitalize } from "@/shared/lib/format";

import {
  FolderCard,
  FolderCardEmpty,
  FolderCardFileList,
  FolderCardFileRow,
  folderCardDeleteActionClass,
  folderCardDownloadActionClass,
} from "./folder-card";

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

/**
 * Folder glyphs by name. Folders are company-defined (Folder Management), so
 * there is no type to key on — only the name. Figma pairs the load folders
 * with specific Untitled UI glyphs (frame 211:9246); everything else is a
 * keyword match, first hit wins, `IconFolder` otherwise.
 */
const FOLDER_ICON_RULES: ReadonlyArray<[RegExp, IconComponent]> = [
  // Load paperwork (Figma 211:9246)
  [/\bbols?\b|bill of lading/, IconFile06],
  [/\bpods?\b|proof of delivery/, IconContainer],
  [/rate ?con/, IconClipboard],
  // Visuals
  [/image|photo|picture|scan/, IconImage01],
  [/video|dashcam|recording/, IconVideoRecorder],
  // Identity & driver credentials
  [/licen[cs]e|\bcdl\b|permit|\bid\b|passport/, IconCreditCard02],
  [/medical|physical|med card|\bdot\b/, IconClipboardCheck],
  [/mvr|psp|background|drug|clearinghouse|screening|record/, IconFileSearch01],
  [/resume|\bcv\b|application|profile|personal/, IconUser02],
  [/training|certif|endorse|safety/, IconShieldTick],
  [/insurance|coverage|liabilit/, IconShield02],
  [/fuel|toll/, IconFuel],
  // Money & legal
  [/invoice|receipt|bill|payment|settlement|payroll/, IconReceiptCheck],
  [/tax|\bw[ -]?[92]\b|1099|bank|void/, IconBank],
  [/contract|agreement|lease|policy|legal/, IconClipboardCheck],
  // Fleet
  [/registration|title|truck|trailer|vehicle|vin|ifta|inspection|maintenance/, IconTruck01],
  [/mail|correspondence|letter/, IconMail02],
];

const folderIcon = (name: string): IconComponent => {
  const key = name.trim().toLowerCase().replace(/[_-]+/g, " ");
  return FOLDER_ICON_RULES.find(([pattern]) => pattern.test(key))?.[1] ?? IconFolder;
};

const formatFolderDisplayName = (name: string) =>
  name
    .split("_")
    .map((word) => capitalize(word))
    .join(" ");

export interface FolderFilesPanelProps {
  folders: Folder[];
  isLoading?: boolean;
  errorMessage?: string | null;
  onUploadToFolder: (folderUuid: string) => void;
  onDeleteFile?: (fileUuid: string) => void | Promise<void>;
  onDownloadFile?: (file: File) => void;
  /** Hide upload affordances (e.g. viewer lacks the file:create permission). */
  canUpload?: boolean;
  emptyFoldersMessage?: string;
}

/**
 * Design-refresh folder/file list for detail-page sidebars (Figma 211:9246).
 * Presentation-only; data fetching lives in feature hooks (`useFilesQuery`, etc.).
 */
export const FolderFilesPanel = ({
  folders,
  isLoading = false,
  errorMessage = null,
  onUploadToFolder,
  onDeleteFile,
  onDownloadFile,
  canUpload = true,
  emptyFoldersMessage = "No folders for this record yet.",
}: FolderFilesPanelProps) => {
  const [openByFolderId, setOpenByFolderId] = useState<Record<string, boolean>>({});

  const toggleFolder = useCallback((folderUuid: string) => {
    setOpenByFolderId((prev) => ({ ...prev, [folderUuid]: !prev[folderUuid] }));
  }, []);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-1">
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-11 w-full rounded-xl" />
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="rounded-xl border border-dashed border-line p-4 text-sm text-label-secondary">
        {errorMessage}
      </div>
    );
  }

  if (folders.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line p-4 text-sm text-label-secondary">
        {emptyFoldersMessage}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      {folders.map((folder) => {
        const files = folder.files ?? [];
        const isOpen = Boolean(openByFolderId[folder.uuid]);
        const FolderIcon = folderIcon(folder.name);
        const displayName = formatFolderDisplayName(folder.name);

        return (
          <FolderCard
            key={folder.uuid}
            icon={FolderIcon}
            title={displayName}
            count={files.length}
            open={isOpen}
            onToggle={() => toggleFolder(folder.uuid)}
            onAdd={canUpload ? () => onUploadToFolder(folder.uuid) : undefined}
            addLabel={`Upload to ${displayName}`}
          >
            {files.length === 0 ? (
              <FolderCardEmpty>None file</FolderCardEmpty>
            ) : (
              <FolderCardFileList>
                {files.map((file) => (
                  <FolderCardFileRow
                    key={file.uuid}
                    name={file.original_filename}
                    actions={
                      <>
                        {onDeleteFile ? (
                          <button
                            type="button"
                            aria-label={`Delete ${file.original_filename}`}
                            onClick={() => void onDeleteFile(file.uuid)}
                            className={folderCardDeleteActionClass}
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
                            className={folderCardDownloadActionClass}
                          >
                            <IconDownload01 className="h-4 w-4" />
                          </button>
                        ) : null}
                      </>
                    }
                  />
                ))}
              </FolderCardFileList>
            )}
          </FolderCard>
        );
      })}
    </div>
  );
};
