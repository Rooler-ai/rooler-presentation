"use client";

import { useState } from "react";

import type { FolderRead as Folder } from "@/shared/api/generated/models";
import {
  FileUploadDialog,
  useDeleteFileMutation,
  useFilesQuery,
  useUploadFilesMutation,
  type OwnerType,
} from "@/features/files";
import { ComplianceFilesDialog, complianceKeys, type ComplianceFile } from "@/features/compliance";
import { useScopeKey } from "@/shared/tenancy";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/components/alert-dialog";
import { useQueryClient } from "@tanstack/react-query";
import { showDeleteErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { IconPlus } from "@/shared/ui/icons";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { capitalize } from "@/shared/lib/format";

/**
 * From `sm` up the grid claims the leftover height and splits it into two rows,
 * so the tiles fit between the header and the footer instead of scrolling.
 * Below that it stacks and each tile keeps its natural height.
 */
const gridClass = "grid grid-cols-1 gap-2 sm:min-h-0 sm:flex-1 sm:grid-cols-2 sm:grid-rows-2";

/** `employment_verification` → `Employment verification`. */
const formatFolderName = (name: string) => {
  const spaced = name.trim().replace(/_/g, " ");
  return capitalize(spaced);
};

/**
 * One system folder as a drop target (Figma 1310:95985).
 *
 * The folder is layered rather than a single picture: back panel, the sheets a
 * non-empty folder holds, then the face over them. Keeping the sheets as their
 * own elements is what lets them slide out from behind the face on hover — and
 * the two flat shapes stay in `public/svg`, so their artwork colours never
 * reach a component.
 */
function FolderCard({
  folder,
  onUpload,
  disabled,
}: {
  folder: Folder;
  onUpload: () => void;
  disabled?: boolean;
}) {
  const count = folder.files?.length ?? 0;

  return (
    <button
      type="button"
      onClick={onUpload}
      disabled={disabled}
      className="flex min-h-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 flex-col items-center justify-center gap-6 overflow-hidden rounded-[20px] border border-line bg-surface-card px-6 py-8 transition-colors hover:bg-surface-secondary sm:py-6"
    >
      {/* The hover group is the folder itself, not the card — the sheets react
          to the pointer being on the folder, not anywhere in the tile. The
          layers inside are positioned in fixed px, so a short viewport scales
          the whole drawing rather than resizing its parts. */}
      <span className="group/folder relative block h-[129px] w-[159px] shrink-0 origin-center [@media(max-height:900px)]:scale-90 [@media(max-height:780px)]:scale-75 [@media(max-height:680px)]:scale-[0.6]">
        {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size static SVG from public; nothing for the optimizer to do */}
        <img
          src="/svg/folder-back.svg"
          alt=""
          className="absolute top-0 left-0 h-[129px] w-[154.461px]"
        />

        {/* Two sheets, fanned on hover so a filled folder shows what it holds.
            `origin-bottom` makes them pivot like paper being lifted out; each
            lands with its left edge 4px lower than its right, so the rotation
            reads as a tilt rather than a lift. */}
        {count > 0 ? (
          <>
            <span className="absolute top-[18px] left-[15px] h-14 w-[124px] origin-bottom rounded-xl bg-white/70 transition-transform duration-200 ease-out group-hover/folder:-translate-y-[12px] group-hover/folder:-rotate-[7deg]" />
            <span className="absolute top-[23px] left-[14px] h-14 w-[135px] origin-bottom rounded-xl bg-white transition-transform duration-200 ease-out group-hover/folder:-translate-y-[6px] group-hover/folder:-rotate-[4deg]" />
          </>
        ) : null}

        {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size static SVG from public; nothing for the optimizer to do */}
        <img
          src="/svg/folder-face.svg"
          alt=""
          className="absolute top-4 left-0 h-[113px] w-[159px]"
        />

        {/* The badge is the folder's state: a plus invites the first upload, a
            count says what is already inside. */}
        <span className="absolute top-[61px] left-1/2 flex size-10 -translate-x-1/2 items-center justify-center rounded-full bg-white/20">
          {count > 0 ? (
            <span className="text-sm leading-none font-medium text-white">{count}</span>
          ) : (
            <IconPlus className="size-6 text-white" />
          )}
        </span>
      </span>

      {/* The count lives in the badge on the folder — repeating it here read as
          a second, unrelated number. */}
      <span className="text-base leading-6 font-medium text-label">
        {formatFolderName(folder.name)}
      </span>
    </button>
  );
}

export type EntityDocumentsStepProps = {
  /**
   * File-management keys owners by the **plural** form (`drivers`, `trucks`) —
   * the singular is rejected with "Invalid owner specified".
   */
  ownerType: OwnerType;
  /** The record created by an earlier step — the folders belong to it. */
  ownerUuid: string;
  /** Shown when the owner has no system folders, e.g. "this truck". */
  emptyOwnerLabel: string;
};

/**
 * The Documents step of a create wizard: the record's system folders as upload
 * targets (Add driver 1310:95985, Add truck 1686:121777).
 *
 * The backend provisions these folders with the record, so the step lists what
 * it gets rather than hardcoding the set — a folder added server-side shows up
 * here without an FE change. Uploads land immediately; there is nothing to
 * submit, so Next just advances.
 *
 * A widget rather than a shared UI primitive: it composes `features/files` and
 * `features/compliance`, which `shared/` may not import.
 */
export function EntityDocumentsStep({
  ownerType,
  ownerUuid,
  emptyOwnerLabel,
}: EntityDocumentsStepProps) {
  const [uploadFolder, setUploadFolder] = useState<Folder | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  // Outlives the dialog's close animation on purpose — clearing it with `open`
  // would blank the title and table mid-exit.
  const [openedFolder, setOpenedFolder] = useState<Folder | null>(null);
  const [filesOpen, setFilesOpen] = useState(false);
  const [deletingFile, setDeletingFile] = useState<ComplianceFile | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const canUpload = useCan(PERMISSIONS.FILE_CREATE);
  const canDelete = useCan(PERMISSIONS.FILE_DELETE);

  const { data: folders = [], isLoading, error } = useFilesQuery({ ownerType, ownerUuid });
  const { mutateAsync: uploadFiles } = useUploadFilesMutation({ ownerType, ownerUuid });
  const { mutateAsync: deleteFile, isPending: isDeleting } = useDeleteFileMutation({
    ownerType,
    ownerUuid,
  });

  /**
   * An empty folder has nothing to show, so the click goes straight to the
   * upload; one with files opens its file list, where Add file leads back here.
   */
  const handleFolderClick = (folder: Folder) => {
    if ((folder.files?.length ?? 0) === 0) {
      setUploadFolder(folder);
      setUploadOpen(true);
      return;
    }
    setOpenedFolder(folder);
    setFilesOpen(true);
  };

  /**
   * The folder cards read from file-management (which the mutations already
   * invalidate); the files modal reads the compliance file list — a different
   * query key, and one the 60s default `staleTime` would otherwise keep serving
   * from cache. Without this the card counts a new upload while the modal it
   * opens still shows the files from before it.
   */
  const invalidateComplianceFiles = () =>
    queryClient.invalidateQueries({ queryKey: complianceKeys.all(scopeKey) });

  const handleUpload = async (files: File[]) => {
    if (!uploadFolder) return;
    try {
      await uploadFiles({ folderUuid: uploadFolder.uuid, files });
      await invalidateComplianceFiles();
      showSuccessToast(files.length === 1 ? "File uploaded" : `${files.length} files uploaded`);
      setUploadOpen(false);
    } catch (err) {
      showErrorToast(getErrorMessage(err));
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingFile) return;
    try {
      await deleteFile(deletingFile.uuid);
      void invalidateComplianceFiles();
      showSuccessToast("File deleted");
      setDeleteOpen(false);
    } catch (err) {
      showDeleteErrorToast(err, "Couldn't delete the file. Please try again.");
    }
  };

  if (isLoading) {
    return (
      <div className={gridClass}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="min-h-[200px] rounded-[20px] sm:min-h-0" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-[240px] items-center justify-center text-center text-sm text-label-secondary">
        {getErrorMessage(error)}
      </div>
    );
  }

  if (folders.length === 0) {
    return (
      <div className="flex min-h-[240px] items-center justify-center text-center text-sm text-label-secondary">
        No document folders for {emptyOwnerLabel} yet.
      </div>
    );
  }

  return (
    <>
      <div className={gridClass}>
        {folders.map((folder) => (
          <FolderCard
            key={folder.uuid}
            folder={folder}
            onUpload={() => handleFolderClick(folder)}
            // An empty folder's only action is the upload itself.
            disabled={!canUpload && (folder.files?.length ?? 0) === 0}
          />
        ))}
      </div>

      <ComplianceFilesDialog
        open={filesOpen}
        onOpenChange={setFilesOpen}
        folderUuid={openedFolder?.uuid ?? null}
        ownerUuid={ownerUuid}
        folderName={openedFolder ? formatFolderName(openedFolder.name) : undefined}
        onAddFile={
          canUpload
            ? () => {
                setUploadFolder(openedFolder);
                setFilesOpen(false);
                setUploadOpen(true);
              }
            : undefined
        }
        onDeleteFile={
          canDelete
            ? (file) => {
                setDeletingFile(file);
                setDeleteOpen(true);
              }
            : undefined
        }
      />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent className="sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this file?</AlertDialogTitle>
            <AlertDialogDescription>
              {deletingFile
                ? `${deletingFile.original_filename} is removed for good, along with the compliance dates and notes recorded against it.`
                : "The file is removed for good."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void handleDeleteConfirm();
              }}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <FileUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onUpload={handleUpload}
        folderName={uploadFolder ? formatFolderName(uploadFolder.name) : undefined}
      />
    </>
  );
}
