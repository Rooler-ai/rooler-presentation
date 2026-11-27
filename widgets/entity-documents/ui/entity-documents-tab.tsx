"use client";

import { getApiErrorMessage, isNotFoundError } from "@/shared/lib/errors";

import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";

import type { FolderRead } from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";
import { complianceKeys } from "@/features/compliance";
import {
  filesApi,
  useDeleteFileMutation,
  useFilesQuery,
  useUploadFilesMutation,
} from "@/features/files";
import type { Folder } from "@/features/files";
import { useBrokerDetailQuery } from "@/features/broker";
import { useDriverDetailQuery } from "@/features/drivers";
import { useTrailerDetailQuery } from "@/features/trailers";
import { useTruckDetailQuery } from "@/features/trucks";
import {
  DOWNLOAD_NOT_IN_SELECTION_MESSAGE,
  downloadOwnerDocuments,
  downloadStoredFile,
} from "@/shared/lib";
import { formatBytes } from "@/shared/hooks/use-file-upload";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast, showDeleteErrorToast, showErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconDownload01, IconUpload01 } from "@/shared/ui/icons";

import { DocumentFolderCard, formatFolderDisplayName } from "./document-folder-card";
import { DocumentUploadDialog } from "./document-upload-dialog";

/** Entities whose detail page carries this tab. Plural — the API's owner type. */
export type EntityDocumentsOwnerType = "drivers" | "trucks" | "trailers" | "brokers" | "companies";

export type EntityDocumentsTabProps = {
  ownerType: EntityDocumentsOwnerType;
  ownerUuid: string;
  /**
   * Names the zip when the owner has no detail query wired here (companies —
   * the caller already holds the record). The per-entity queries below stay
   * the source for the original four owners.
   */
  ownerName?: string;
  /**
   * Owner-specific additions to one folder card: a control at the header's end and a
   * strip under it.
   * Return null for folders that get none.
   */
  renderFolderExtras?: (folder: FolderRead) => FolderExtras | null;
};

export interface FolderExtras {
  headerAction?: ReactNode;
  beneathHeader?: ReactNode;
}

/** Singular noun for the empty line, so it reads about the record on screen. */
const OWNER_NOUN: Record<EntityDocumentsOwnerType, string> = {
  drivers: "driver",
  trucks: "truck",
  trailers: "trailer",
  brokers: "broker",
  companies: "company",
};

/** Minimal shape the download/view/delete handlers need — a file uuid + name. */
type DownloadableFile = { uuid: string; original_filename: string };

/**
 * Documents tab of an entity detail page (driver: Figma 1560:114035 /
 * 1578:116438, truck: 1795:127921, trailer: 2044:166156 — the same screen,
 * only the folder set differs, and that comes from the backend): a header with
 * "Download all" / "Bulk upload" actions over the record's document folders,
 * each a card that expands to a table of its files. The files feature owns the
 * data and mutations; this widget composes them into the Figma layout.
 */
export function EntityDocumentsTab({
  ownerType,
  ownerUuid,
  ownerName: ownerNameProp,
  renderFolderExtras,
}: EntityDocumentsTabProps) {
  const canCreateFile = useCan(PERMISSIONS.FILE_CREATE);
  const canDeleteFile = useCan(PERMISSIONS.FILE_DELETE);
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);

  // Names the zip. Only the owner's own query runs — the other is disabled by
  // its null uuid — and it is already in cache, since the page shell around
  // this tab reads it, so this costs nothing.
  const { data: driver } = useDriverDetailQuery(ownerType === "drivers" ? ownerUuid : null);
  const { data: truck } = useTruckDetailQuery(ownerType === "trucks" ? ownerUuid : null);
  const { data: trailer } = useTrailerDetailQuery(ownerType === "trailers" ? ownerUuid : null);
  const { data: broker } = useBrokerDetailQuery(ownerType === "brokers" ? ownerUuid : null);
  const ownerName = (
    ownerNameProp ??
    (ownerType === "drivers"
      ? (driver?.full_name ?? "")
      : ownerType === "trucks"
        ? (truck?.truck_number ?? "")
        : ownerType === "trailers"
          ? (trailer?.trailer_number ?? "")
          : (broker?.name ?? ""))
  ).trim();

  const filesQuery = useFilesQuery({ ownerType, ownerUuid });
  const uploadMutation = useUploadFilesMutation({ ownerType, ownerUuid });
  const deleteMutation = useDeleteFileMutation({ ownerType, ownerUuid });

  const folders = filesQuery.data ?? [];
  const totalFiles = folders.reduce((sum, folder) => sum + (folder.files?.length ?? 0), 0);
  // A zip is streamed as it is built, so it carries no `Content-Length` and the
  // browser can only show an indeterminate spinner. Saying up front how big it
  // is keeps a slow download from reading as a hang. Summed from the listing
  // rather than asked for — the endpoint only reports it once a link is minted.
  const totalBytes = folders.reduce(
    (sum, folder) => sum + (folder.files ?? []).reduce((n, file) => n + (file.file_size ?? 0), 0),
    0,
  );

  // The folder cards read from file-management (which the mutations already
  // invalidate), but the expanded table reads the compliance file list — a
  // different query key. Refresh it too so uploads/deletes show without a reload.
  const invalidateComplianceFiles = () =>
    queryClient.invalidateQueries({ queryKey: complianceKeys.all(scopeKey) });

  const handleUpload = async (folderUuid: string, files: File[]) => {
    await uploadMutation.mutateAsync({ folderUuid, files });
    await invalidateComplianceFiles();
  };

  // Open the file in a new tab for preview. The tab is opened synchronously
  // (inside the click gesture, so popup blockers allow it) and pointed at the
  // presigned URL once it arrives.
  const handleViewFile = (file: DownloadableFile) => {
    const tab = window.open("", "_blank");
    void filesApi
      .getFileViewUrl(file.uuid)
      .then(({ url }) => {
        if (tab) tab.location.replace(url);
        else window.open(url, "_blank", "noopener,noreferrer");
      })
      .catch((error: unknown) => {
        tab?.close();
        showErrorToast(getApiErrorMessage(error, "Failed to open the file. Please try again."));
      });
  };

  const handleDeleteFile = (file: DownloadableFile) => {
    void deleteMutation
      .mutateAsync(file.uuid)
      .then(() => invalidateComplianceFiles())
      .catch((error: unknown) => {
        showDeleteErrorToast(error, "Failed to delete the file. Please try again.");
      });
  };

  // Both bulk buttons hit the same owner endpoint, which zips server-side —
  // `folder_uuid` is what narrows it to one category. That is "this record,
  // within this category", not "this folder": folders are global category
  // templates, so the folder-wide endpoint would return every driver's CDL in
  // the company.
  //
  // The archive is always named after the record. Without a `filename` every
  // download lands as `drivers.zip`, and three of them collide as
  // `drivers(1).zip`, `drivers(2).zip`. No extension — the server appends it.
  const downloadDocuments = async (folder?: Folder) => {
    try {
      await downloadOwnerDocuments({
        ownerType,
        ownerUuid,
        folderUuid: folder?.uuid,
        filename: [ownerName, folder && formatFolderDisplayName(folder.name)]
          .filter(Boolean)
          .join(" - "),
      });
    } catch (error) {
      // The backend's `detail` is written to be shown — "There are no documents
      // here." on a 400, and on a 413 the message names the limit and suggests
      // downloading one category instead.
      showErrorToast(getApiErrorMessage(error, "Failed to start the download. Please try again."));
    }
  };

  const handleDownloadAll = async () => {
    if (isDownloadingAll || totalFiles === 0) return;
    setIsDownloadingAll(true);
    try {
      await downloadDocuments();
    } finally {
      setIsDownloadingAll(false);
    }
  };

  const handleDownloadFolder = (folder: Folder) => {
    void downloadDocuments(folder);
  };

  // One file still resolves its own link: `file.path` in the list response is a
  // raw storage key, and the single-file endpoint saves under the original
  // filename rather than zipping. The link request carries the page's company
  // selection: a file of an unselected company (a stale tab) is a 404.
  const handleDownloadFile = (file: DownloadableFile) => {
    void downloadStoredFile(file.uuid).catch((error: unknown) => {
      if (isNotFoundError(error)) showErrorToast(DOWNLOAD_NOT_IN_SELECTION_MESSAGE);
      else showApiErrorToast(error, "Failed to download the file. Please try again.");
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 bg-surface p-3">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-medium text-label">Documents</h2>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="text-primary"
            onClick={() => void handleDownloadAll()}
            disabled={totalFiles === 0 || isDownloadingAll}
            title={
              totalFiles > 0
                ? `Download ${totalFiles} document${totalFiles === 1 ? "" : "s"} as a zip (${formatBytes(totalBytes)})`
                : undefined
            }
          >
            <IconDownload01 className="size-4" />
            Download ({totalFiles})
          </Button>
          {canCreateFile ? (
            <Button
              variant="outline"
              className="text-primary"
              onClick={() => setUploadDialogOpen(true)}
              disabled={folders.length === 0}
            >
              <IconUpload01 className="size-4" />
              Bulk Upload
            </Button>
          ) : null}
        </div>
      </div>

      {filesQuery.isLoading ? (
        <div className="flex flex-col gap-1.5">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full rounded-2xl" />
          ))}
        </div>
      ) : filesQuery.error ? (
        <div className="rounded-2xl border border-dashed border-line p-4 text-sm text-label-secondary">
          Failed to load documents.
        </div>
      ) : folders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-4 text-sm text-label-secondary">
          No documents for this {OWNER_NOUN[ownerType]} yet.
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {folders.map((folder) => (
            <DocumentFolderCard
              key={folder.uuid}
              folder={folder}
              ownerUuid={ownerUuid}
              onDownloadFolder={handleDownloadFolder}
              onViewFile={handleViewFile}
              onDownloadFile={handleDownloadFile}
              onDeleteFile={canDeleteFile ? handleDeleteFile : undefined}
              {...renderFolderExtras?.(folder)}
            />
          ))}
        </div>
      )}

      <DocumentUploadDialog
        open={uploadDialogOpen}
        onOpenChange={setUploadDialogOpen}
        folders={folders}
        onUpload={handleUpload}
      />
    </div>
  );
}
