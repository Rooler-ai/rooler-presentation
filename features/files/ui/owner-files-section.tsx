"use client";

import type { FileRead as File, FolderRead as Folder } from "@/shared/api/generated/models";
import { FlatFilesPanel, FolderFilesPanel, FolderManagerFilesPanel } from "@/shared/ui";

export type OwnerFilesSectionLayout = "entity-detail" | "embedded";
/**
 * `manager` = the classic collapsible tree; `compact` = the Figma folder cards;
 * `flat` = a single flat file list (no folder chrome, Figma 888:34846).
 */
export type OwnerFilesSectionVariant = "manager" | "compact" | "flat";

export interface OwnerFilesSectionProps {
  folders: Folder[];
  isLoading?: boolean;
  errorMessage?: string | null;
  onUploadToFolder: (folderUuid: string) => void;
  onDeleteFile?: (fileUuid: string) => void | Promise<void>;
  onDownloadFile?: (file: File) => void;
  canUpload?: boolean;
  layout?: OwnerFilesSectionLayout;
  variant?: OwnerFilesSectionVariant;
  sectionId?: string;
  sectionTitle?: string;
  emptyFoldersMessage?: string;
  innerTitle?: string;
}

export const OwnerFilesSection = ({
  folders,
  isLoading = false,
  errorMessage = null,
  onUploadToFolder,
  onDeleteFile,
  onDownloadFile,
  canUpload,
  layout = "entity-detail",
  variant = "manager",
  sectionId = "files",
  sectionTitle = "Files & Documents",
  emptyFoldersMessage = "No folders for this record yet.",
  innerTitle = "Attachments",
}: OwnerFilesSectionProps) => {
  const panel =
    variant === "flat" ? (
      <FlatFilesPanel
        folders={folders}
        isLoading={isLoading}
        errorMessage={errorMessage}
        onUploadToFolder={onUploadToFolder}
        onDeleteFile={onDeleteFile}
        onDownloadFile={onDownloadFile}
        canUpload={canUpload}
      />
    ) : variant === "compact" ? (
      <FolderFilesPanel
        folders={folders}
        isLoading={isLoading}
        errorMessage={errorMessage}
        onUploadToFolder={onUploadToFolder}
        onDeleteFile={onDeleteFile}
        onDownloadFile={onDownloadFile}
        canUpload={canUpload}
        emptyFoldersMessage={emptyFoldersMessage}
      />
    ) : (
      <FolderManagerFilesPanel
        folders={folders}
        isLoading={isLoading}
        errorMessage={errorMessage}
        onUploadToFolder={onUploadToFolder}
        onDeleteFile={onDeleteFile}
        onDownloadFile={onDownloadFile}
        canUpload={canUpload}
        emptyFoldersMessage={emptyFoldersMessage}
        innerTitle={innerTitle}
      />
    );

  if (layout === "embedded") {
    return panel;
  }

  return (
    <div id={sectionId} className="scroll-mt-6">
      <div className="space-y-1">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {sectionTitle}
        </h3>
        {panel}
      </div>
    </div>
  );
};
