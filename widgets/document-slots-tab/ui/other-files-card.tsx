"use client";

import { useMemo, useState } from "react";

import {
  documentOwnerUpdatePermission,
  fileFolderLabel,
  otherFileLine,
  otherFilesByFolder,
  useDeleteDocumentFileMutation,
  useDocumentSlotsQuery,
  useUploadDocumentMutation,
  openDocumentFile,
  type DocumentSlotsOwner,
} from "@/entities/document-slots";
import type { SlotFileRead } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  FileUploadDialog,
  showApiErrorToast,
  showDeleteErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  IconArrowNarrowRight,
  IconDotsVertical,
  IconDownload01,
  IconEye,
  IconFile06,
  IconTrash01,
  IconUpload01,
} from "@/shared/ui/icons";

import { MoveToSlotDialog } from "./move-to-slot-dialog";

/** 50 MB — the File Manager's limit. */
const MAX_SIZE = 50 * 1024 * 1024;

/** The picker's value for the default folder (Other files): no `folder_uuid` is sent. */
const DEFAULT_FOLDER = "__other_files__";

const reportOpenFailure = (error: unknown, name: string) => {
  logger.captureException(error, { source: "document-slots/other-files" });
  showApiErrorToast(error, `Couldn't open ${name}.`);
};

/**
 * "Other files" under a truck's, trailer's or driver's slot grids (handoff 09): every
 * file of the owner that sits in no slot — the `insurance` folder, Other files
 * (`truck_other` / `trailer_other`), company-made folders, files with no
 * folder — grouped under their folder's name (`folder_name`), newest upload
 * first. Upload (any type, 50 MB; `truck:update` / `trailer:update`) goes to
 * Other files, or to another of the owner's folders picked in the dialog (the
 * tab's `folders`: exactly what `folder_uuid` accepts, Other files first). A row's menu opens or downloads the file
 * (`file:read`), moves it into a slot (`…:update`), or deletes it for good
 * (`file:delete`). The File Manager keeps the folder tree; this page shows the
 * files flat.
 */
export function OtherFilesCard({ owner }: { owner: DocumentSlotsOwner }) {
  const { data, isLoading, isError } = useDocumentSlotsQuery(owner);
  const upload = useUploadDocumentMutation(owner);
  const remove = useDeleteDocumentFileMutation(owner);
  const canUpdate = useCan(documentOwnerUpdatePermission(owner));
  const canDelete = useCan(PERMISSIONS.FILE_DELETE);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [folderUuid, setFolderUuid] = useState(DEFAULT_FOLDER);
  const [moving, setMoving] = useState<SlotFileRead | null>(null);
  const [deleting, setDeleting] = useState<SlotFileRead | null>(null);

  // The tab's own list of what `folder_uuid` accepts. Other files comes first
  // and is the default (no `folder_uuid` sent), so it's left out of the options.
  const folderOptions = useMemo(
    () =>
      (data?.folders ?? []).slice(1).map((folder) => ({
        value: folder.uuid,
        label: folder.label?.trim() || fileFolderLabel(folder.code) || folder.code,
      })),
    [data?.folders],
  );
  const pickedFolder = folderOptions.find((option) => option.value === folderUuid) ?? null;

  const files = data?.other_files ?? [];
  const groups = otherFilesByFolder(files);
  const targets = (data?.slots ?? []).filter((slot) => slot.can_upload);

  // FileUploadDialog closes only when this resolves: a failure rethrows so the
  // dialog stays open with the files for another go.
  const handleUpload = async (picked: File[]) => {
    for (const file of picked) {
      try {
        await upload.mutateAsync({
          files: [file],
          ...(pickedFolder ? { folder_uuid: pickedFolder.value } : {}),
        });
      } catch (error) {
        logger.captureException(error, { source: "document-slots/other-files" });
        showApiErrorToast(error, `Couldn't upload ${file.name}.`);
        throw error;
      }
    }
    showSuccessToast(
      picked.length === 1 ? `${picked[0]?.name} uploaded.` : `${picked.length} files uploaded.`,
    );
    setFolderUuid(DEFAULT_FOLDER);
  };

  const handleDelete = async () => {
    if (!deleting) return;
    try {
      await remove.mutateAsync(deleting.uuid);
      showSuccessToast(`${deleting.name} deleted.`);
      setDeleting(null);
    } catch (error) {
      showDeleteErrorToast(error, `Couldn't delete ${deleting.name}.`);
    }
  };

  const summary = isError
    ? "Could not load the files."
    : files.length === 0
      ? "Files that aren’t one of the documents above."
      : `${files.length} ${files.length === 1 ? "file" : "files"}`;

  return (
    <section className="flex flex-col gap-3 bg-surface p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col font-medium">
          <h2 className="text-lg/6.5 text-label">Other files</h2>
          {isLoading ? (
            <Skeleton className="mt-1 h-4 w-32" />
          ) : (
            <p className="text-sm/5 text-label-tertiary">{summary}</p>
          )}
        </div>
        {canUpdate ? (
          <Button
            type="button"
            variant="outline"
            className="h-9 shrink-0 rounded-[10px]"
            onClick={() => setUploadOpen(true)}
          >
            <IconUpload01 className="size-4" aria-hidden />
            Upload
          </Button>
        ) : null}
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-14 rounded-2xl" />
          ))}
        </div>
      ) : files.length > 0 ? (
        <div className="flex flex-col gap-3">
          {groups.map((group) => (
            <section key={group.name} className="flex flex-col gap-1.5" aria-label={group.name}>
              <h3 className="text-sm/5 font-medium text-label-secondary">
                {group.name}
                <span className="text-label-tertiary"> · {group.files.length}</span>
              </h3>
              <ul className="flex flex-col gap-2">
                {group.files.map((file) => (
                  <li
                    key={file.uuid}
                    className="flex min-w-0 items-center gap-3 rounded-2xl border border-line px-3 py-2.5"
                  >
                    <IconFile06 className="size-5 shrink-0 text-label-tertiary" aria-hidden />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm/5 font-medium text-label" title={file.name}>
                        {file.name}
                      </span>
                      <span className="truncate text-xs/5 text-label-tertiary">
                        {otherFileLine(file)}
                      </span>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 shrink-0 rounded-lg"
                          aria-label={`Actions for ${file.name}`}
                        >
                          <IconDotsVertical className="size-4" aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onSelect={() =>
                            void openDocumentFile(owner, file.uuid, "view").catch(
                              (error: unknown) => reportOpenFailure(error, file.name),
                            )
                          }
                        >
                          <IconEye className="size-4" aria-hidden />
                          View
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() =>
                            void openDocumentFile(owner, file.uuid, "download").catch(
                              (error: unknown) => reportOpenFailure(error, file.name),
                            )
                          }
                        >
                          <IconDownload01 className="size-4" aria-hidden />
                          Download
                        </DropdownMenuItem>
                        {canUpdate && targets.length > 0 ? (
                          <DropdownMenuItem onSelect={() => setMoving(file)}>
                            <IconArrowNarrowRight className="size-4" aria-hidden />
                            Move to slot…
                          </DropdownMenuItem>
                        ) : null}
                        {canDelete ? (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onSelect={() => setDeleting(file)}
                            >
                              <IconTrash01 className="size-4" aria-hidden />
                              Delete
                            </DropdownMenuItem>
                          </>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : null}

      <FileUploadDialog
        open={uploadOpen}
        onOpenChange={(next) => {
          setUploadOpen(next);
          if (!next) setFolderUuid(DEFAULT_FOLDER);
        }}
        onUpload={handleUpload}
        folderName={pickedFolder?.label ?? "Other files"}
        maxSize={MAX_SIZE}
        beforeDropzone={
          folderOptions.length > 0 ? (
            <label className="flex flex-col gap-1 text-sm/5 font-medium text-label-secondary">
              Folder
              <Select value={folderUuid} onValueChange={setFolderUuid}>
                <SelectTrigger aria-label="Folder" className="h-9 rounded-[10px] border-line">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={DEFAULT_FOLDER}>Other files</SelectItem>
                  {folderOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          ) : null
        }
      />
      <MoveToSlotDialog
        owner={owner}
        file={moving}
        slots={targets}
        open={moving !== null}
        onOpenChange={(open) => {
          if (!open) setMoving(null);
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={`Delete ${deleting?.name ?? "this file"}?`}
        description="The file is deleted from the File Manager for good."
        pendingLabel="Deleting…"
        isPending={remove.isPending}
        onConfirm={() => void handleDelete()}
      />
    </section>
  );
}
