"use client";

import { getApiErrorMessage, isNotFoundError } from "@/shared/lib/errors";

import { useState } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { type File as StoredFile, type OwnerType } from "@/features/files/api/files";
import { DOWNLOAD_NOT_IN_SELECTION_MESSAGE, downloadStoredFile } from "@/shared/lib";
import { httpStatusOf } from "@/shared/lib/monitoring";
import {
  ConfirmDialog,
  showApiErrorToast,
  showDeleteErrorToast,
  showErrorToast,
} from "@/shared/ui";

import { FileUploadDialog } from "./file-upload-dialog";
import { OwnerFilesSection, type OwnerFilesSectionVariant } from "./owner-files-section";
import {
  useCreateFolderMutation,
  useDeleteFileMutation,
  useFilesQuery,
  useUploadFilesMutation,
} from "../hooks";

/** Folder the first upload creates for an owner the backend doesn't provision. */
const DEFAULT_FOLDER_NAME = "Documents";

export interface FilesSectionProps {
  ownerType: OwnerType;
  ownerUuid: string;
  /** `compact` renders the Figma sidebar cards (load details); defaults to the classic tree. */
  variant?: OwnerFilesSectionVariant;
  /** Name of the folder created on demand (see {@link DEFAULT_FOLDER_NAME}). */
  defaultFolderName?: string;
}

export const FilesSection = ({
  ownerType,
  ownerUuid,
  variant,
  defaultFolderName = DEFAULT_FOLDER_NAME,
}: FilesSectionProps) => {
  const canCreateFile = useCan(PERMISSIONS.FILE_CREATE);
  const canDeleteFile = useCan(PERMISSIONS.FILE_DELETE);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [selectedFolderName, setSelectedFolderName] = useState<string | null>(null);

  const filesQuery = useFilesQuery({ ownerType, ownerUuid });
  const uploadMutation = useUploadFilesMutation({ ownerType, ownerUuid });
  const deleteMutation = useDeleteFileMutation({ ownerType, ownerUuid });
  const [fileToDelete, setFileToDelete] = useState<string | null>(null);
  const createFolderMutation = useCreateFolderMutation({ ownerType, ownerUuid });

  const folders = filesQuery.data ?? [];

  const openUploadInto = (folder: { uuid: string; name: string }) => {
    setSelectedFolderId(folder.uuid);
    setSelectedFolderName(folder.name);
    setUploadDialogOpen(true);
  };

  /**
   * Upload needs a `folder_uuid`. Owners the backend provisions always have
   * one; the rest would be stuck with no upload target, so the first upload
   * creates the folder — on the click, never on mere render.
   */
  const handleUploadToFolder = async (folderId: string) => {
    if (folderId) {
      const folder = folders.find((item) => item.uuid === folderId);
      openUploadInto({ uuid: folderId, name: folder?.name ?? "" });
      return;
    }

    try {
      const created = await createFolderMutation.mutateAsync(defaultFolderName);
      openUploadInto(created);
    } catch (error) {
      // A folder name is unique per location and the create is a 409 when it
      // already exists — two quick uploads race here. The folder IS there, so
      // re-read the list and upload into it instead of failing the click.
      if (httpStatusOf(error) === 409) {
        const { data } = await filesQuery.refetch();
        const existing = data?.find((folder) => folder.name === defaultFolderName);
        if (existing) {
          openUploadInto(existing);
          return;
        }
      }
      showErrorToast(getApiErrorMessage(error, "Could not prepare a folder for this record"));
    }
  };

  const handleUpload = async (files: File[]) => {
    if (!selectedFolderId) return;
    await uploadMutation.mutateAsync({ folderUuid: selectedFolderId, files });
  };

  // The trash icon only asks; the delete runs from the confirm dialog. A failure
  // is told here and not rethrown: a document kept for its retention period
  // (409) says until when.
  const confirmDeleteFile = async () => {
    if (!fileToDelete) return;
    try {
      await deleteMutation.mutateAsync(fileToDelete);
    } catch (error) {
      showDeleteErrorToast(error, "Couldn't delete the file. Please try again.");
    } finally {
      setFileToDelete(null);
    }
  };

  // `file.path` in the list response is a raw storage key, not a link — the
  // download goes through `/file-manager/files/{uuid}/download-url`, whose
  // signature saves the file under its original name instead of rendering it
  // inline (which is what the sibling `/url` link does).
  //
  // The link request carries the page's company selection: a record of a
  // company that is no longer selected (a stale tab) answers 404, not 403.
  const handleDownloadFile = (file: StoredFile) => {
    void downloadStoredFile(file.uuid).catch((error: unknown) => {
      if (isNotFoundError(error)) {
        showErrorToast(DOWNLOAD_NOT_IN_SELECTION_MESSAGE);
        return;
      }
      showApiErrorToast(error, "Failed to get the download link. Please try again.");
    });
  };

  return (
    <div>
      <OwnerFilesSection
        folders={folders}
        isLoading={filesQuery.isLoading || createFolderMutation.isPending}
        errorMessage={filesQuery.error ? "Failed to load files" : null}
        onUploadToFolder={(folderUuid) => void handleUploadToFolder(folderUuid)}
        onDeleteFile={canDeleteFile ? setFileToDelete : undefined}
        onDownloadFile={handleDownloadFile}
        canUpload={canCreateFile}
        layout="embedded"
        variant={variant}
      />

      <ConfirmDialog
        open={fileToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deleteMutation.isPending) setFileToDelete(null);
        }}
        title="Delete this file?"
        description="The file is removed from this record. This can't be undone."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={() => void confirmDeleteFile()}
      />

      <FileUploadDialog
        open={uploadDialogOpen}
        onOpenChange={setUploadDialogOpen}
        onUpload={handleUpload}
        folderName={selectedFolderName ?? undefined}
      />
    </div>
  );
};
