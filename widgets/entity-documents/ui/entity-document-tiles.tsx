"use client";

import { useState } from "react";

import {
  filesApi,
  useDeleteFileMutation,
  useFilesQuery,
  useUploadFilesMutation,
  type File as StoredFile,
  type Folder,
  type OwnerType,
} from "@/features/files";
import { useUploadFiles } from "@/shared/hooks";
import { downloadStoredFile, logger } from "@/shared/lib";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  showApiErrorToast,
  showDeleteErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { DocumentSlotModal, DocumentSlotsGridCard } from "@/shared/ui/document-slots";

import { folderSubline, RESTRICTED_FOLDER_EMPTY_TEXT } from "../lib/folder-subline";
import { formatFolderDisplayName } from "./document-folder-card";

export interface EntityDocumentTilesProps {
  /** Plural — the API's owner type. */
  ownerType: OwnerType;
  ownerUuid: string;
  /**
   * Folder short names ("damage_photos") in the order the design lays them
   * out; folders not named follow in the API's order. Omitted → the API's order.
   */
  order?: readonly string[];
  /**
   * No heading and no padding of its own: the tiles sit inside a panel that
   * already says "Documents" (a tab switch over them — the asset page).
   */
  bare?: boolean;
  /** Each file's line names who uploaded it ("Uploaded Oct 03, 2026 by Sage Ali"). Off → the date alone. */
  showUploader?: boolean;
  /**
   * Set while nothing may be deleted (a crash under a legal hold — the backend
   * answers a delete with 409): the files offer no Delete. `null` / omitted →
   * Delete as the permission allows.
   */
  deleteBlockedReason?: string | null;
}

/** "Damage Photos" / "damage_photos" → "damage_photos". */
const shortName = (name: string) => name.trim().toLowerCase().replace(/\s+/g, "_");

/**
 * A tile's title: the folder's own `label` when the backend sends one (a
 * crash's `crash_police_report` is labelled "Police report", BAC-497), else
 * its name in title case.
 */
const folderTitle = (folder: Folder) =>
  folder.label?.trim() || formatFolderDisplayName(folder.name);

const sortFolders = (folders: readonly Folder[], order?: readonly string[]) => {
  if (!order) return [...folders];
  const rank = (folder: Folder) => {
    const i = order.indexOf(shortName(folder.name));
    return i < 0 ? order.length : i;
  };
  return [...folders].sort((a, b) => rank(a) - rank(b));
};

/**
 * A record's document folders as tiles (Figma 5847:90497, a claim's Documents
 * tab): the folder glyph (primary once it holds files), the folder's name and
 * how many files it holds, three across. A tile opens the folder: its files
 * with View / Download / Delete, and the upload well. The files feature owns
 * the data; the folders themselves come from the backend per owner type.
 */
export function EntityDocumentTiles({
  ownerType,
  ownerUuid,
  order,
  bare = false,
  showUploader = false,
  deleteBlockedReason = null,
}: EntityDocumentTilesProps) {
  const canRead = useCan(PERMISSIONS.FILE_READ);
  const canCreate = useCan(PERMISSIONS.FILE_CREATE);
  const canDelete = useCan(PERMISSIONS.FILE_DELETE);
  const filesQuery = useFilesQuery({ ownerType, ownerUuid });
  const uploadMutation = useUploadFilesMutation({ ownerType, ownerUuid });
  const deleteMutation = useDeleteFileMutation({ ownerType, ownerUuid });
  // The open folder; kept while the modal fades out so it closes with its content.
  const [openUuid, setOpenUuid] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [toDelete, setToDelete] = useState<StoredFile | null>(null);

  const folders = sortFolders(filesQuery.data ?? [], order);
  const folder = folders.find((f) => f.uuid === openUuid) ?? null;
  const folderName = folder ? folderTitle(folder) : "";

  const send = async (picked: globalThis.File[]) => {
    if (!folder || picked.length === 0) return;
    try {
      await uploadMutation.mutateAsync({ folderUuid: folder.uuid, files: picked });
      showSuccessToast(
        picked.length === 1
          ? `${picked[0]!.name} uploaded`
          : `${picked.length} files uploaded to ${folderName}`,
      );
    } catch (error) {
      logger.captureException(error, { source: "entity-documents/tiles/upload" });
      showApiErrorToast(error, "Couldn't upload the files.");
    } finally {
      upload.actions.clearFiles();
    }
  };

  // `useFileUpload` calls the latest `onFilesChange`, so it sees the folder on screen.
  const upload = useUploadFiles({
    multiple: true,
    onFilesChange: (picked) => {
      const files = picked.map((p) => p.file).filter((f) => f instanceof File);
      if (files.length > 0) void send(files);
    },
  });

  // View opens the signed link in a tab opened inside the click, so it isn't blocked.
  const view = (file: StoredFile) => {
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    filesApi
      .getFileViewUrl(file.uuid)
      .then(({ url }) => {
        if (tab) tab.location.href = url;
        else window.open(url, "_blank", "noopener,noreferrer");
      })
      .catch((error: unknown) => {
        tab?.close();
        logger.captureException(error, { source: "entity-documents/tiles/view" });
        showApiErrorToast(error, `Couldn't open ${file.original_filename}.`);
      });
  };

  const download = (file: StoredFile) =>
    void downloadStoredFile(file.uuid).catch((error: unknown) => {
      logger.captureException(error, { source: "entity-documents/tiles/download" });
      showApiErrorToast(error, `Couldn't download ${file.original_filename}.`);
    });

  const busy = uploadMutation.isPending || deleteMutation.isPending;
  // One row per file: the modal draws the first as `file`, the rest as `moreFiles`.
  const rows = (folder?.files ?? []).map((file) => ({
    name: file.original_filename,
    subline: [
      file.file_size_formatted,
      showUploader && file.uploaded_by?.full_name
        ? `Uploaded ${formatDate(file.created_at)} by ${file.uploaded_by.full_name}`
        : `Uploaded ${formatDate(file.created_at)}`,
    ]
      .filter(Boolean)
      .join(" · "),
    onView: canRead ? () => view(file) : undefined,
    onDownload: canRead ? () => download(file) : undefined,
    onDelete: canDelete && !deleteBlockedReason ? () => setToDelete(file) : undefined,
  }));

  return (
    <DocumentSlotsGridCard
      title="Documents"
      hideTitle={bare}
      isLoading={filesQuery.isLoading}
      slots={folders.map((f) => ({
        key: f.uuid,
        title: folderTitle(f),
        subline: folderSubline(f),
        onFile: (f.files?.length ?? 0) > 0,
      }))}
      onOpen={(uuid) => {
        setOpenUuid(uuid);
        setModalOpen(true);
      }}
      className={bare ? "p-0" : "p-4"}
    >
      {filesQuery.isError ? (
        <p className="text-sm/5 font-medium text-label-tertiary">Couldn’t load the documents.</p>
      ) : null}
      <DocumentSlotModal
        open={modalOpen && folder !== null}
        onOpenChange={(next) => {
          if (!busy) setModalOpen(next);
        }}
        title={folderName}
        file={rows[0] ?? null}
        moreFiles={rows.slice(1)}
        upload={
          canCreate
            ? {
                files: upload,
                isPending: uploadMutation.isPending,
                caption: "Up to 10 files, 100 MB each",
              }
            : null
        }
        emptyText={
          folder?.restricted ? RESTRICTED_FOLDER_EMPTY_TEXT : "Nothing in this folder yet."
        }
      />
      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(next) => {
          if (!next) setToDelete(null);
        }}
        title="Delete this file?"
        description={toDelete?.original_filename}
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={() => {
          if (!toDelete) return;
          deleteMutation.mutate(toDelete.uuid, {
            onSuccess: () => {
              showSuccessToast(`${toDelete.original_filename} deleted`);
              setToDelete(null);
            },
            onError: (error) => {
              logger.captureException(error, { source: "entity-documents/tiles/delete" });
              showDeleteErrorToast(error, `Couldn't delete ${toDelete.original_filename}.`);
            },
          });
        }}
      />
    </DocumentSlotsGridCard>
  );
}
